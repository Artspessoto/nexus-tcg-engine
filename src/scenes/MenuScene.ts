import Phaser from "phaser";
import { ToonButton } from "../objects/ToonButton";
import { FullscreenButton } from "../objects/FullscreenButton";
import { LanguageManager } from "../managers/language/LanguageManager";
import { TRANSLATIONS } from "../constants/Translations";
import { LAYOUT_CONFIG } from "../constants/LayoutConfig";
import { THEME_CONFIG } from "../constants/ThemeConfig";
import { adjustHexColor, drawToonPanel } from "../utils/PanelGraphics";
import type { Difficulty, Lang } from "../types/GameTypes";

export class MenuScene extends Phaser.Scene {
  private selectedDifficulty: Difficulty = "MEDIUM";
  private diffButtons: Map<Difficulty, Phaser.GameObjects.Text> = new Map();
  private diffBgs: Map<Difficulty, Phaser.GameObjects.Graphics> = new Map();
  private currentLang!: Lang;
  private isBattlePackReady: boolean = false;
  private pendingTransition: (() => void) | null = null;
  private isTransitioning: boolean = false;

  constructor() {
    super("MenuScene");
  }

  preload() {
    this.load.image("background", "assets/system/menu_background.jpg");
  }

  create() {
    this.dismissInitialLoader();
    this.pendingTransition = null;
    this.isTransitioning = false;
    this.isBattlePackReady = this.hasBattlePackLoaded();

    const { SCREEN, MENU } = LAYOUT_CONFIG;
    const { COLORS, FONTS, COMPONENTS } = THEME_CONFIG;

    this.currentLang = LanguageManager.getInstance().currentLanguage;
    const strings = TRANSLATIONS[this.currentLang].menu;

    const bg = this.add.image(SCREEN.CENTER_X, SCREEN.CENTER_Y, "background");
    bg.setDisplaySize(SCREEN.WIDTH, 900);
    this.add.rectangle(
      SCREEN.CENTER_X,
      SCREEN.CENTER_Y,
      SCREEN.WIDTH,
      SCREEN.HEIGHT,
      COLORS.OVERLAY_BLACK,
      0.5,
    );

    this.add
      .text(
        SCREEN.CENTER_X,
        MENU.TITLE_Y,
        "TOON CASTLE",
        FONTS.STYLES.MAIN_TITLE,
      )
      .setOrigin(0.5);

    this.add
      .text(
        SCREEN.CENTER_X,
        MENU.SUBTITLE_Y,
        strings.select_diff,
        FONTS.STYLES.MENU_SUBTITLE,
      )
      .setOrigin(0.5);

    const diffs: { id: Difficulty; label: string; color: string }[] = [
      { id: "EASY", label: strings.easy, color: "#5cd67a" },
      { id: "MEDIUM", label: strings.medium, color: "#ffd43b" },
      // TODO: implement 100% hard difficulty
      // { id: "HARD", label: strings.hard, color: "#ff5c5c" },
    ];

    const totalWidth = (diffs.length - 1) * MENU.DIFF_BUTTONS.SPACING;
    const startX = SCREEN.CENTER_X - totalWidth / 2;

    diffs.forEach((diff, index) => {
      const xPos = startX + index * MENU.DIFF_BUTTONS.SPACING;
      const yPos = MENU.DIFF_BUTTONS.Y;

      const bgGraphics = this.add.graphics();
      this.diffBgs.set(diff.id, bgGraphics);

      const btn = this.add
        .text(xPos, yPos - 2, diff.label, {
          fontFamily: FONTS.FAMILY_DISPLAY,
          fontSize: "26px",
          letterSpacing: 1,
        })
        .setOrigin(0.5)
        .setShadow(0, 2, "#000000", 2, false, true);

      this.diffButtons.set(diff.id, btn);

      const hitZone = this.add
        .zone(xPos, yPos, MENU.DIFF_BUTTONS.WIDTH, MENU.DIFF_BUTTONS.HEIGHT)
        .setInteractive({ useHandCursor: true });

      hitZone.on("pointerover", () => {
        if (this.selectedDifficulty !== diff.id) {
          this.drawDifficultyButton(diff.id, diff.color, false, true);
        }
      });

      hitZone.on("pointerout", () => {
        if (this.selectedDifficulty !== diff.id) {
          this.drawDifficultyButton(diff.id, diff.color, false, false);
        }
      });

      hitZone.on("pointerdown", () =>
        this.updateDifficulty(diff.id, diff.color),
      );
    });

    this.updateDifficulty("MEDIUM", "#ffd43b");

    const startBtn = new ToonButton(this, {
      x: SCREEN.CENTER_X,
      y: MENU.ACTIONS.START_Y,
      text: strings.start,
      fontSize: "22px",
    });

    startBtn.on("pointerdown", () => {
      this.requestSceneTransition(() => {
        this.scene.start("NameScene", { difficulty: this.selectedDifficulty });
      });
    });

    const tutorialBtn = new ToonButton(this, {
      x: SCREEN.CENTER_X,
      y: MENU.ACTIONS.GUIDE_Y + 6,
      text: strings.tutorial,
      fontSize: "19px",
      ...COMPONENTS.BUTTONS.SECONDARY,
    });

    // guideBtn.on("pointerdown", () => {
    //   this.scene.pause();
    //   this.scene.launch("GuideScene");
    // });
    tutorialBtn.on("pointerdown", () => {
      this.requestSceneTransition(() => {
        this.scene.launch("TutorialUIScene");
        this.scene.start("TutorialBoardScene");
      });
    });

    this.createLanguagePicker();

    new FullscreenButton(this, {
      x: MENU.FULLSCREEN_BUTTON.X,
      y: MENU.FULLSCREEN_BUTTON.Y,
      width: MENU.FULLSCREEN_BUTTON.WIDTH,
      height: MENU.FULLSCREEN_BUTTON.HEIGHT,
    });

    if (!this.isBattlePackReady) {
      this.startBattlePackPreload(strings.loading_assets);
    }
  }

  private dismissInitialLoader(): void {
    if (typeof document === "undefined") return;
    const loader = document.getElementById("loading-overlay");
    if (!loader || loader.classList.contains("is-hidden")) return;

    loader.classList.add("is-hidden");
    window.setTimeout(() => loader.remove(), 300);
  }

  private hasBattlePackLoaded(): boolean {
    return (
      this.textures.exists("battle_ui") &&
      this.textures.exists("card_illustrations_monsters") &&
      this.textures.exists("card_illustrations_supports") &&
      this.textures.exists("versus_background")
    );
  }

  private startBattlePackPreload(label: string): void {
    const { SCREEN } = LAYOUT_CONFIG;
    const { COLORS, FONTS } = THEME_CONFIG;

    const barWidth = 300;
    const barHeight = 10;
    const barX = SCREEN.CENTER_X - barWidth / 2;
    const barY = SCREEN.HEIGHT - 36;

    const container = this.add.container(0, 0);
    const barBg = this.add.graphics();
    barBg.fillStyle(0x0c0907, 0.85);
    barBg.fillRoundedRect(barX, barY, barWidth, barHeight, 5);
    barBg.lineStyle(1.5, COLORS.GOLD_METAL, 0.9);
    barBg.strokeRoundedRect(barX, barY, barWidth, barHeight, 5);

    const barFill = this.add.graphics();
    const statusText = this.add
      .text(SCREEN.CENTER_X, barY - 14, `${label} 0%`, {
        fontFamily: FONTS.FAMILY_PRIMARY,
        fontSize: "14px",
        fontStyle: "bold",
        color: "#f2e6cf",
      })
      .setOrigin(0.5);

    container.add([barBg, barFill, statusText]);

    const onProgress = (value: number) => {
      const pct = Math.min(100, Math.round(value * 100));
      barFill.clear();
      if (value > 0) {
        barFill.fillStyle(0xffcc00, 1);
        barFill.fillRoundedRect(
          barX + 2,
          barY + 2,
          Math.max(6, (barWidth - 4) * value),
          barHeight - 4,
          4,
        );
      }
      statusText.setText(`${label} ${pct}%`);
    };

    const onComplete = () => {
      this.isBattlePackReady = true;
      this.load.off(Phaser.Loader.Events.PROGRESS, onProgress);

      this.tweens.add({
        targets: container,
        alpha: 0,
        duration: 250,
        onComplete: () => container.destroy(),
      });

      if (this.pendingTransition) {
        const next = this.pendingTransition;
        this.pendingTransition = null;
        this.callNextScene(next);
      }
    };

    this.load.on(Phaser.Loader.Events.PROGRESS, onProgress);
    this.load.once(Phaser.Loader.Events.COMPLETE, onComplete);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.load.off(Phaser.Loader.Events.PROGRESS, onProgress);
      this.load.off(Phaser.Loader.Events.COMPLETE, onComplete);
    });

    this.load.pack("battle_pack", "assets/assets-pack.json", "battle_assets");
    this.load.start();
  }

  private requestSceneTransition(fn: () => void): void {
    if (this.isTransitioning) return;

    if (!this.isBattlePackReady) {
      this.pendingTransition = fn;
      return;
    }

    this.callNextScene(fn);
  }

  private updateDifficulty(difficulty: Difficulty, activeColor: string) {
    this.selectedDifficulty = difficulty;

    this.diffButtons.forEach((_btn, id) => {
      const isSelected = id === difficulty;
      this.drawDifficultyButton(id, activeColor, isSelected, false);
    });
  }

  private drawDifficultyButton(
    id: Difficulty,
    activeColor: string,
    isSelected: boolean,
    isHovered: boolean,
  ): void {
    const { DIFF_BUTTONS } = LAYOUT_CONFIG.MENU;
    const btn = this.diffButtons.get(id)!;
    const graphics = this.diffBgs.get(id)!;

    const w = DIFF_BUTTONS.WIDTH;
    const h = DIFF_BUTTONS.HEIGHT;
    const x = btn.x - w / 2;
    const y = btn.y + 2 - h / 2;
    const radius = 14;
    const bevel = 5;

    graphics.clear();

    // Drop shadow
    graphics.fillStyle(0x000000, 0.45);
    graphics.fillRoundedRect(x, y + 4, w, h, radius);

    if (isSelected) {
      const borderHex =
        Phaser.Display.Color.HexStringToColor(activeColor).color;
      const fillHex = adjustHexColor(borderHex, 0.22);

      // 3D base lip
      graphics.fillStyle(adjustHexColor(borderHex, 0.42), 1);
      graphics.fillRoundedRect(x, y, w, h, radius);

      // Clean raised face tinted to match active difficulty color
      graphics.fillStyle(fillHex, 0.96);
      graphics.fillRoundedRect(x, y, w, h - bevel, radius);

      // Outer dark + active border
      graphics.lineStyle(5, 0x0c0907, 0.9);
      graphics.strokeRoundedRect(x, y, w, h, radius);
      graphics.lineStyle(3, borderHex, 1);
      graphics.strokeRoundedRect(x, y, w, h, radius);

      btn.setStyle({ color: activeColor }).setAlpha(1);
    } else {
      const fillHex = isHovered ? 0x241f1b : 0x151210;
      const borderHex = isHovered ? 0xb89b52 : 0x7a6842;

      // 3D base lip
      graphics.fillStyle(adjustHexColor(fillHex, 0.55), 0.95);
      graphics.fillRoundedRect(x, y, w, h, radius);

      // Deep dark raised face matching NameScene & language pill
      graphics.fillStyle(fillHex, 0.92);
      graphics.fillRoundedRect(x, y, w, h - bevel, radius);

      // Outer dark + subtle aged bronze border
      graphics.lineStyle(4, 0x0a0806, 0.85);
      graphics.strokeRoundedRect(x, y, w, h, radius);
      graphics.lineStyle(2, borderHex, 0.95);
      graphics.strokeRoundedRect(x, y, w, h, radius);

      btn.setStyle({ color: isHovered ? "#ffffff" : "#cfc7b8" }).setAlpha(0.95);
    }
  }

  private createLanguagePicker(): void {
    const { MENU } = LAYOUT_CONFIG;
    const { COLORS, FONTS } = THEME_CONFIG;
    const langPickerY = MENU.LANG_PICKER.Y;
    const isPT = this.currentLang === "pt-BR";

    const pillX = MENU.LANG_PICKER.PT_X - 16;
    const pillY = langPickerY - 8;
    const pillW = MENU.LANG_PICKER.EN_X - MENU.LANG_PICKER.PT_X + 60;
    const pillH = 38;

    const pillBg = this.add.graphics();
    drawToonPanel(pillBg, {
      x: pillX,
      y: pillY,
      width: pillW,
      height: pillH,
      radius: 10,
      borderColor: COLORS.GOLD_METAL,
      borderWidth: 2,
      alpha: 0.88,
      showRivets: false,
      showShadow: true,
    });

    const btnPT = this.add
      .text(MENU.LANG_PICKER.PT_X, langPickerY, "PT", {
        fontFamily: FONTS.FAMILY_PRIMARY,
        fontSize: "18px",
        color: isPT ? COLORS.GOLD_GLOW : "#8a90a2",
        fontStyle: "bold",
      })
      .setInteractive({ useHandCursor: true });

    this.add
      .text(
        (MENU.LANG_PICKER.PT_X + MENU.LANG_PICKER.EN_X) / 2 + 10,
        langPickerY,
        "|",
        {
          fontFamily: FONTS.FAMILY_PRIMARY,
          fontSize: "18px",
          color: "#52586a",
        },
      )
      .setOrigin(0.5, 0);

    const btnEN = this.add
      .text(MENU.LANG_PICKER.EN_X, langPickerY, "EN", {
        fontFamily: FONTS.FAMILY_PRIMARY,
        fontSize: "18px",
        color: !isPT ? COLORS.GOLD_GLOW : "#8a90a2",
        fontStyle: "bold",
      })
      .setInteractive({ useHandCursor: true });

    btnPT.on("pointerdown", () => {
      if (isPT) return;
      LanguageManager.getInstance().setLanguage("pt-BR");
      this.scene.restart();
    });

    btnEN.on("pointerdown", () => {
      if (!isPT) return;
      LanguageManager.getInstance().setLanguage("en");
      this.scene.restart();
    });
  }

  private callNextScene(fn: () => void) {
    if (this.isTransitioning) return;
    this.isTransitioning = true;

    this.cameras.main.fadeOut(500, 0, 0, 0);
    this.cameras.main.once("camerafadeoutcomplete", () => {
      fn();
    });
  }
}
