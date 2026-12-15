import Phaser from "phaser";
import type { CardId } from "@/constants/CardDatabase";
import { PLAYER_INITIAL_DECK } from "@/constants/DeckConfig";
import { LAYOUT_CONFIG } from "../constants/LayoutConfig";
import { THEME_CONFIG } from "../constants/ThemeConfig";
import { TRANSLATIONS } from "../constants/Translations";
import { LanguageManager } from "../managers/language/LanguageManager";
import type { Difficulty } from "../types/GameTypes";

export type PhaserLaunchConfig =
  | {
      mode: "game";
      difficulty: Difficulty;
      playerName: string;
      playerDeckIds: CardId[];
    }
  | { mode: "tutorial" };

export class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  preload() {
    const { SCREEN } = LAYOUT_CONFIG;
    const { COLORS, FONTS } = THEME_CONFIG;
    const lang = LanguageManager.getInstance().currentLang;
    const label = TRANSLATIONS[lang].menu.loading_assets;

    const barWidth = 340;
    const barHeight = 14;
    const barX = SCREEN.CENTER_X - barWidth / 2;
    const barY = SCREEN.CENTER_Y + 24;

    this.add
      .text(SCREEN.CENTER_X, SCREEN.CENTER_Y - 36, "TOON CASTLE", {
        fontFamily: FONTS.FAMILY_DISPLAY,
        fontSize: "48px",
        color: COLORS.GOLD_PRIMARY,
        stroke: "#000000",
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    const statusText = this.add
      .text(SCREEN.CENTER_X, barY - 18, `${label} 0%`, {
        fontFamily: FONTS.FAMILY_PRIMARY,
        fontSize: "16px",
        fontStyle: "bold",
        color: "#f2e6cf",
      })
      .setOrigin(0.5);

    const barBg = this.add.graphics();
    barBg.fillStyle(0x0c0907, 0.9);
    barBg.fillRoundedRect(barX, barY, barWidth, barHeight, 7);
    barBg.lineStyle(2, COLORS.GOLD_METAL, 0.95);
    barBg.strokeRoundedRect(barX, barY, barWidth, barHeight, 7);

    const barFill = this.add.graphics();

    this.load.on(Phaser.Loader.Events.PROGRESS, (value: number) => {
      const pct = Math.min(100, Math.round(value * 100));
      barFill.clear();
      if (value > 0) {
        barFill.fillStyle(0xffcc00, 1);
        barFill.fillRoundedRect(
          barX + 2,
          barY + 2,
          Math.max(8, (barWidth - 4) * value),
          barHeight - 4,
          5,
        );
      }
      statusText.setText(`${label} ${pct}%`);
    });

    if (!this.textures.exists("background")) {
      this.load.image("background", "assets/system/menu_background.jpg");
    }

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

    if (launchConfig?.mode === "tutorial") {
      this.scene.launch("TutorialUIScene");
      this.scene.start("TutorialBoardScene");
      return;
    }

    this.scene.start("VersusScene", {
      playerName: launchConfig?.playerName ?? "Player",
      difficulty: launchConfig?.difficulty ?? "MEDIUM",
      playerDeckIds: [
        ...(launchConfig?.playerDeckIds ?? PLAYER_INITIAL_DECK),
      ],
    });
  }
}
