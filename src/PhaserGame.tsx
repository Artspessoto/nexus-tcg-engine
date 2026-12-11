import { useEffect, useRef } from "react";
import type { PhaserGameHandle } from "./game/createPhaserGame";

export function PhaserGame() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let isCancelled = false;
    let gameHandle: PhaserGameHandle | null = null;

    void import("./game/createPhaserGame").then(
      async ({ createPhaserGame }) => {
        const handle = await createPhaserGame(container);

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
  }, []);

  return <div id="game-container" ref={containerRef} />;
}
