import { useEffect, useRef, useState } from "react";
import { BattleOverlays } from "./components/modals/BattleOverlays";
import { EventBus } from "./events/EventBus";
import { GameEvent } from "./events/GameEvents";
import type {
  PhaserGameHandle,
  PhaserLaunchConfig,
} from "./game/createPhaserGame";
import { useLanguage } from "./hooks/useLanguage";

interface PhaserGameProps {
  launchConfig: PhaserLaunchConfig;
  onReturnToMenu: () => void;
}

const PROGRESS_REVEAL_DELAY_MS = 350;

// Wrapper that manages the lazy-loaded Phaser engine lifecycle and transition overlay
export function PhaserGame({ launchConfig, onReturnToMenu }: PhaserGameProps) {
  const { t } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onReturnRef = useRef(onReturnToMenu);
  const [loadProgress, setLoadProgress] = useState(0);
  const [isEngineReady, setIsEngineReady] = useState(false);
  const [showProgress, setShowProgress] = useState(false);

  useEffect(() => {
    onReturnRef.current = onReturnToMenu;
  }, [onReturnToMenu]);

  useEffect(() => {
    const handleReturnToMenu = () => {
      onReturnRef.current();
    };

    EventBus.on(GameEvent.RETURN_TO_MENU, handleReturnToMenu);
    return () => {
      EventBus.off(GameEvent.RETURN_TO_MENU, handleReturnToMenu);
    };
  }, []);

  useEffect(() => {
    if (isEngineReady) return;

    const timer = window.setTimeout(() => {
      setShowProgress(true);
    }, PROGRESS_REVEAL_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [isEngineReady]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let isCancelled = false;
    let gameHandle: PhaserGameHandle | null = null;

    void import("./game/createPhaserGame").then(
      async ({ createPhaserGame }) => {
        const handle = await createPhaserGame(container, launchConfig, {
          onProgress: (value) => {
            if (!isCancelled) {
              setLoadProgress(Math.min(100, Math.round(value * 100)));
            }
          },
          onReady: () => {
            if (!isCancelled) {
              setLoadProgress(100);
              setIsEngineReady(true);
            }
          },
        });

        // Guard against React StrictMode unmounting before async font/game boot finishes
        if (isCancelled) {
          handle.destroy();
          return;
        }

        gameHandle = handle;
      },
    );

    return () => {
      isCancelled = true;
      gameHandle?.destroy();
      gameHandle = null;
      EventBus.clearBattleListeners();
    };
  }, [launchConfig]);

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#0c0a08]">
      {/*ambient castle stone backdrop behind the 16:9 Phaser canvas*/}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 scale-110 bg-cover bg-center blur-md brightness-[0.38] saturate-75"
        style={{
          backgroundImage: "url('/assets/system/menu_background.jpg')",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.68)_100%)]"
      />

      <div id="game-container" ref={containerRef} />

      {/* Cinematic dark transition curtain; only shows progress bar on slower loads (>350ms) */}
      <div
        role="status"
        aria-live="polite"
        aria-hidden={isEngineReady}
        className={`fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#0c0a08] px-6 transition-opacity duration-300 ${
          isEngineReady ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        {showProgress && !isEngineReady && (
          <div className="flex w-full max-w-xs flex-col items-center gap-3 text-center animate-in fade-in duration-200">
            <p className="text-sm font-extrabold tracking-wide text-[#f2e6cf]">
              {t.menu.loading_assets} {loadProgress}%
            </p>
            <div className="h-3 w-full overflow-hidden rounded-full border-2 border-toon-metal bg-[#151210] p-0.5 shadow-lg">
              <div
                className="h-full rounded-full bg-linear-to-r from-[#d49b00] to-toon-gold transition-[width] duration-150"
                style={{ width: `${Math.max(loadProgress, 6)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <BattleOverlays onReturnToMenu={onReturnToMenu} />
    </div>
  );
}
