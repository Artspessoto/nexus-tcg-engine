import { useEffect, useRef } from "react";
import { EventBus } from "./events/EventBus";
import { GameEvent } from "./events/GameEvents";
import type {
  PhaserGameHandle,
  PhaserLaunchConfig,
} from "./game/createPhaserGame";

interface PhaserGameProps {
  launchConfig: PhaserLaunchConfig;
  onReturnToMenu: () => void;
}

export function PhaserGame({ launchConfig, onReturnToMenu }: PhaserGameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onReturnRef = useRef(onReturnToMenu);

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
    };
  }, [launchConfig]);

  return <div id="game-container" ref={containerRef} />;
}
