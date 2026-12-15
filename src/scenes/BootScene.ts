import Phaser from "phaser";
import type { CardId } from "@/constants/CardDatabase";
import { PLAYER_INITIAL_DECK } from "@/constants/DeckConfig";
import type { Difficulty } from "../types/GameTypes";

export type PhaserLaunchConfig =
  | {
      mode: "game";
      difficulty: Difficulty;
      playerName: string;
      playerDeckIds: CardId[];
    }
  | { mode: "tutorial" };

export interface PhaserBootCallbacks {
  onProgress?: (progress: number) => void;
  onReady?: () => void;
}

export class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  preload() {
    const callbacks = this.registry.get("bootCallbacks") as
      | PhaserBootCallbacks
      | undefined;

    // const barWidth = 340;
    // const barHeight = 14;
    // const barX = SCREEN.CENTER_X - barWidth / 2;
    // const barY = SCREEN.CENTER_Y + 24;

    // this.add
    //   .text(SCREEN.CENTER_X, SCREEN.CENTER_Y - 36, "TOON CASTLE", {
    //     fontFamily: FONTS.FAMILY_DISPLAY,
    //     fontSize: "48px",
    //     color: COLORS.GOLD_PRIMARY,
    //     stroke: "#000000",
    //     strokeThickness: 6,
    //   })
    //   .setOrigin(0.5);

    // const statusText = this.add
    //   .text(SCREEN.CENTER_X, barY - 18, `${label} 0%`, {
    //     fontFamily: FONTS.FAMILY_PRIMARY,
    //     fontSize: "16px",
    //     fontStyle: "bold",
    //     color: "#f2e6cf",
    //   })
    //   .setOrigin(0.5);

    // const barBg = this.add.graphics();
    // barBg.fillStyle(0x0c0907, 0.9);
    // barBg.fillRoundedRect(barX, barY, barWidth, barHeight, 7);
    // barBg.lineStyle(2, COLORS.GOLD_METAL, 0.95);
    // barBg.strokeRoundedRect(barX, barY, barWidth, barHeight, 7);

    // const barFill = this.add.graphics();

    this.load.on(Phaser.Loader.Events.PROGRESS, (value: number) => {
      callbacks?.onProgress?.(value);
    });

    const hasBattlePack =
      this.textures.exists("battle_ui") &&
      this.textures.exists("card_illustrations_monsters") &&
      this.textures.exists("card_illustrations_supports") &&
      this.textures.exists("versus_background");

    if (!hasBattlePack) {
      this.load.pack("battle_pack", "assets/assets-pack.json", "battle_assets");
    }
  }

  create() {
    const launchConfig = this.registry.get("launchConfig") as
      | PhaserLaunchConfig
      | undefined;
    const callbacks = this.registry.get("bootCallbacks") as
      | PhaserBootCallbacks
      | undefined;

    callbacks?.onProgress?.(1);

    if (launchConfig?.mode === "tutorial") {
      this.scene.launch("TutorialUIScene");
      this.scene.start("TutorialBoardScene");
    } else {
      this.scene.start("VersusScene", {
        playerName: launchConfig?.playerName ?? "Player",
        difficulty: launchConfig?.difficulty ?? "MEDIUM",
        playerDeckIds: [
          ...(launchConfig?.playerDeckIds ?? PLAYER_INITIAL_DECK),
        ],
      });
    }

    //wait one animation frame so the target scene paints before the React transition fades out
    requestAnimationFrame(() => {
      callbacks?.onReady?.();
    });
  }
}
