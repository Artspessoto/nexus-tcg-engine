import Phaser from "phaser";
import { MenuScene } from "./scenes/MenuScene";
import { NameScene } from "./scenes/NameScene";
import "./styles/ui.css";
import { GuideScene } from "./scenes/GuideScene";
import { BattleScene } from "./scenes/BattleScene";
import { GraveyardScene } from "./scenes/GraveyardScene";
import { LAYOUT_CONFIG } from "./constants/LayoutConfig";
import { DeckPreviewScene } from "./scenes/DeckPreviewScene";
import { PauseScene } from "./scenes/PauseScene";
import { VersusScene } from "./scenes/VersusScene";
import { TutorialBoardScene } from "./scenes/TutorialBoardScene";
import { TutorialUIScene } from "./scenes/TutorialUIScene";

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: LAYOUT_CONFIG.SCREEN.WIDTH,
  height: LAYOUT_CONFIG.SCREEN.HEIGHT,
  parent: "game-container",
  backgroundColor: "#1a1a1a",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    max: {
      width: LAYOUT_CONFIG.SCREEN.MAX_WIDTH,
      height: LAYOUT_CONFIG.SCREEN.MAX_HEIGHT,
    },
  },
  render: {
    antialias: true,
    roundPixels: true,
  },
  dom: {
    createContainer: true,
  },
  input: {
    gamepad: true,
    activePointers: 2,
  },
  scene: [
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

async function startGame(): Promise<void> {
  if ("fonts" in document) {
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
      //fb
    }
  }

  new Phaser.Game(config);
}

void startGame();
