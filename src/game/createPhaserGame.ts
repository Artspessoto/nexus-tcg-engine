import Phaser from "phaser";
import { BootScene, type PhaserLaunchConfig } from "../scenes/BootScene";
import { MenuScene } from "../scenes/MenuScene";
import { NameScene } from "../scenes/NameScene";
import { GuideScene } from "../scenes/GuideScene";
import { BattleScene } from "../scenes/BattleScene";
import { GraveyardScene } from "../scenes/GraveyardScene";
import { LAYOUT_CONFIG } from "../constants/LayoutConfig";
import { DeckPreviewScene } from "../scenes/DeckPreviewScene";
import { PauseScene } from "../scenes/PauseScene";
import { VersusScene } from "../scenes/VersusScene";
import { TutorialBoardScene } from "../scenes/TutorialBoardScene";
import { TutorialUIScene } from "../scenes/TutorialUIScene";

export type { PhaserLaunchConfig };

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

    // Mobile browsers often fire resize/orientationchange before layout settles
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
): Promise<PhaserGameHandle> {
  await waitForFonts();

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    width: LAYOUT_CONFIG.SCREEN.WIDTH,
    height: LAYOUT_CONFIG.SCREEN.HEIGHT,
    parent,
    backgroundColor: "#1a1a1a",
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
      mipmapFilter: "LINEAR_MIPMAP_LINEAR"
    },
    dom: {
      createContainer: true,
    },
    input: {
      gamepad: true,
      activePointers: 2,
    },
    callbacks: {
      preBoot: (bootedGame) => {
        bootedGame.registry.set("launchConfig", launchConfig);
      },
    },
    scene: [
      BootScene,
      MenuScene,
      TutorialBoardScene,
      TutorialUIScene,
      NameScene,
      GuideScene,
      BattleScene,
      GraveyardScene,
      DeckPreviewScene,
      VersusScene,
      PauseScene,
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
