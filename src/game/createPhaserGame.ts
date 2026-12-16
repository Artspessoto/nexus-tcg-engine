import Phaser from "phaser";
import {
  BootScene,
  type PhaserBootCallbacks,
  type PhaserLaunchConfig,
} from "../scenes/BootScene";
import { BattleScene } from "../scenes/BattleScene";
import { LAYOUT_CONFIG } from "../constants/LayoutConfig";
import { VersusScene } from "../scenes/VersusScene";
import { TutorialBoardScene } from "../scenes/TutorialBoardScene";
import { TutorialUIScene } from "../scenes/TutorialUIScene";

export type { PhaserBootCallbacks, PhaserLaunchConfig };

export interface PhaserGameHandle {
  game: Phaser.Game;
  destroy: () => void;
}

async function waitForFonts(): Promise<void> {
  if (!("fonts" in document)) return;

  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('400 48px "Lilita One"'),
        document.fonts.load('600 16px "Nunito"'),
        document.fonts.load('700 18px "Nunito"'),
        document.fonts.load('800 18px "Nunito"'),
        document.fonts.ready,
      ]),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);
  } catch {
    // Fallback gracefully if font loading rejects
  }
}

function setupViewportRefresh(game: Phaser.Game): () => void {
  const timers: number[] = [];

  const clearTimers = () => {
    while (timers.length > 0) {
      const id = timers.pop();
      if (id !== undefined) window.clearTimeout(id);
    }
  };

  const scheduleRefresh = () => {
    clearTimers();

    const runRefresh = () => {
      const activeEl = document.activeElement;
      const isTyping =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement;

      if (!isTyping) {
        window.scrollTo(0, 0);
      }

      game.scale.getParentBounds();
      game.scale.refresh();
    };

    //mobile browsers often fire resize/orientationchange before layout settles
    timers.push(window.setTimeout(runRefresh, 150));
    timers.push(window.setTimeout(runRefresh, 350));
  };

  window.addEventListener("orientationchange", scheduleRefresh);
  window.addEventListener("resize", scheduleRefresh);
  window.visualViewport?.addEventListener("resize", scheduleRefresh);
  document.addEventListener("fullscreenchange", scheduleRefresh);

  return () => {
    clearTimers();
    window.removeEventListener("orientationchange", scheduleRefresh);
    window.removeEventListener("resize", scheduleRefresh);
    window.visualViewport?.removeEventListener("resize", scheduleRefresh);
    document.removeEventListener("fullscreenchange", scheduleRefresh);
  };
}

export async function createPhaserGame(
  parent: string | HTMLElement,
  launchConfig: PhaserLaunchConfig,
  bootCallbacks?: PhaserBootCallbacks,
): Promise<PhaserGameHandle> {
  await waitForFonts();

  const renderScale = Math.min(
    Math.max(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 1),
    2,
  );

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    width: Math.round(LAYOUT_CONFIG.SCREEN.WIDTH * renderScale),
    height: Math.round(LAYOUT_CONFIG.SCREEN.HEIGHT * renderScale),
    parent,
    backgroundColor: "#0c0a08",
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      fullscreenTarget: document.documentElement,
      max: {
        width: LAYOUT_CONFIG.SCREEN.MAX_WIDTH,
        height: LAYOUT_CONFIG.SCREEN.MAX_HEIGHT,
      },
    },
    render: {
      antialias: true,
      roundPixels: false,
      mipmapFilter: "LINEAR_MIPMAP_LINEAR",
    },
    input: {
      gamepad: true,
      activePointers: 2,
    },
    callbacks: {
      preBoot: (bootedGame) => {
        bootedGame.registry.set("renderScale", renderScale);
        bootedGame.registry.set("launchConfig", launchConfig);
        if (bootCallbacks) {
          bootedGame.registry.set("bootCallbacks", bootCallbacks);
        }
      },
    },
    scene: [
      BootScene,
      VersusScene,
      BattleScene,
      TutorialBoardScene,
      TutorialUIScene,
    ],
  };

  const game = new Phaser.Game(config);
  const cleanupViewport = setupViewportRefresh(game);

  return {
    game,
    destroy: () => {
      cleanupViewport();
      game.destroy(true);
    },
  };
}
