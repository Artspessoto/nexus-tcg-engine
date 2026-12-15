import { useEffect, useRef } from "react";
import { EventBus } from "./events/EventBus";
import type {
  PhaserGameHandle,
  PhaserLaunchConfig,
} from "./game/createPhaserGame";
import { BattleOverlays } from "./components/modals/BattleOverlays";

interface PhaserGameProps {
  launchConfig: PhaserLaunchConfig;
  onReturnToMenu: () => void;
}

//wrapper that sets engine (phaser) and its own lifecycle
export function PhaserGame({ launchConfig, onReturnToMenu }: PhaserGameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onReturnRef = useRef(onReturnToMenu);

  useEffect(() => {
    onReturnRef.current = onReturnToMenu;
  }, [onReturnToMenu]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let isCancelled = false;
    let gameHandle: PhaserGameHandle | null = null;

    void import("./game/createPhaserGame").then(
      async ({ createPhaserGame }) => {
        const handle = await createPhaserGame(container, launchConfig);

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
      {/*ambient dungeon stone backdrop behind the 16:9 Phaser canvas*/}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 scale-110 bg-cover bg-center blur-sm brightness-[0.55] saturate-90"
        style={{
          backgroundImage:
            "url('/assets/battle/background/battle_scene_1.jpeg')",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_center,transparent_50%,rgba(0,0,0,0.55)_100%)]"
      />

      <div id="game-container" ref={containerRef} />

      <BattleOverlays onReturnToMenu={onReturnToMenu} />
    </div>
  );
}
