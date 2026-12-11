import Phaser from "phaser";
import { ToonButton } from "../objects/ToonButton";
import { LanguageManager } from "../managers/language/LanguageManager";
import { TRANSLATIONS } from "../constants/Translations";
import { LAYOUT_CONFIG } from "../constants/LayoutConfig";
import { THEME_CONFIG } from "../constants/ThemeConfig";
import { drawToonPanel } from "../utils/PanelGraphics";
import type { NameTranslations } from "../types/GameTypes";

export class NameScene extends Phaser.Scene {
  private difficulty: string = "";
  private warningText!: Phaser.GameObjects.Text;
  private isSubmitting: boolean = false;
  private readonly MAX_NAME_LENGTH = 12;

  constructor() {
    super("NameScene");
  }

  preload() {
    this.load.html("nameform", "assets/templates/name-input.html");
  }

  init(data: { difficulty: string }) {
    this.difficulty = data.difficulty;
    this.isSubmitting = false;
  }

  create() {
    const lang = LanguageManager.getInstance().currentLang;
    const text: NameTranslations = TRANSLATIONS[lang].name_scene;

    const { SCREEN } = LAYOUT_CONFIG;
    const { COLORS, FONTS, COMPONENTS } = THEME_CONFIG;

    this.add
      .image(SCREEN.CENTER_X, SCREEN.CENTER_Y, "background")
      .setDisplaySize(SCREEN.WIDTH, SCREEN.HEIGHT + 180)
      .setAlpha(0.6);
    this.add.rectangle(
      SCREEN.CENTER_X,
      SCREEN.CENTER_Y,
      SCREEN.WIDTH,
      SCREEN.HEIGHT,
      COLORS.OVERLAY_BLACK,
      0.7,
    );

    const panelW = 440;
    const panelH = 400;
    const panelX = SCREEN.CENTER_X - panelW / 2;
    const panelY = SCREEN.CENTER_Y - panelH / 2;

    const panel = this.add.graphics();
    drawToonPanel(panel, {
      x: panelX,
      y: panelY,
      width: panelW,
      height: panelH,
      radius: 18,
      borderColor: COLORS.GOLD_METAL,
      borderWidth: 2.5,
      alpha: 0.88,
    });

    this.add
      .text(SCREEN.CENTER_X, panelY + 64, text.title, {
        fontSize: "38px",
        color: COLORS.GOLD_PRIMARY,
        fontFamily: FONTS.FAMILY_DISPLAY,
        stroke: "#000000",
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    const inputElement = this.add
      .dom(SCREEN.CENTER_X, panelY + 150)
      .createFromCache("nameform");

    this.warningText = this.add
      .text(SCREEN.CENTER_X, panelY + 206, "", {
        fontSize: "15px",
        color: "#ff6b6b",
        fontStyle: "bold",
        fontFamily: FONTS.FAMILY_PRIMARY,
      })
      .setOrigin(0.5)
      .setAlpha(0); //"invisible"(transparent)

    const confirmBtn = new ToonButton(this, {
      x: SCREEN.CENTER_X,
      y: panelY + 266,
      text: text.confirm,
      fontSize: "20px",
      width: 270,
      height: 54,
    });

    const backToMenuBtn = new ToonButton(this, {
      x: SCREEN.CENTER_X,
      y: panelY + 334,
      text: text.back_to_menu,
      fontSize: "18px",
      ...COMPONENTS.BUTTONS.SECONDARY,
      width: 270,
      height: 50,
    });

    const nameInput = inputElement.getChildByName(
      "nameField",
    ) as HTMLInputElement | null;

    let blurRefreshTimer: number | undefined;
    const handleInputBlur = () => {
      window.scrollTo(0, 0);
      if (blurRefreshTimer !== undefined) window.clearTimeout(blurRefreshTimer);
      blurRefreshTimer = window.setTimeout(() => {
        this.scale.refresh();
      }, 150);
    };
    const handleInputKeydown = (event: KeyboardEvent) => {
      if (event.key === "Enter") {
        event.preventDefault();
        nameInput?.blur();
        this.callNextScene(text, inputElement);
      }
    };

    nameInput?.addEventListener("blur", handleInputBlur);
    nameInput?.addEventListener("keydown", handleInputKeydown);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      nameInput?.removeEventListener("blur", handleInputBlur);
      nameInput?.removeEventListener("keydown", handleInputKeydown);
      if (blurRefreshTimer !== undefined) window.clearTimeout(blurRefreshTimer);
    });

    backToMenuBtn.once("pointerdown", () => {
      this.scene.start("MenuScene");
    });

    this.input.keyboard?.once("keydown-ESC", () => {
      this.scene.start("MenuScene");
    });

    this.input.keyboard?.on("keydown-ENTER", () => {
      this.callNextScene(text, inputElement);
    });

    confirmBtn.on("pointerdown", () => {
      nameInput?.blur();
      this.callNextScene(text, inputElement);
    });
  }

  private callNextScene(
    translation: NameTranslations,
    element: Phaser.GameObjects.DOMElement,
  ) {
    if (this.isSubmitting) return;

    const { ANIMATIONS } = THEME_CONFIG;
    const nameInput = element.getChildByName("nameField") as HTMLInputElement;
    const playerName = nameInput.value.trim();

    this.warningText.setAlpha(0);

    if (playerName.length == 0) {
      this.showWarning(translation.warnings.empty_name, element);
    } else if (playerName.length > this.MAX_NAME_LENGTH) {
      this.showWarning(
        translation.warnings.too_long_name.replace(
          "{max}",
          `${this.MAX_NAME_LENGTH}`,
        ),
        element,
      );
    } else {
      this.isSubmitting = true;
      //deck preview scene transition
      this.tweens.add({
        targets: element,
        alpha: 0,
        duration: ANIMATIONS.DURATIONS.SLOW,
      });

      this.cameras.main.fadeOut(500, 0, 0, 0);
      this.cameras.main.once("camerafadeoutcomplete", () => {
        this.scene.start("DeckPreviewScene", {
          playerName: playerName,
          difficulty: this.difficulty,
        });
      });
    }
  }

  private showWarning(message: string, element: Phaser.GameObjects.DOMElement) {
    const { SCREEN } = LAYOUT_CONFIG;
    const baseCenterX = SCREEN.CENTER_X;

    //block other tween between preview effect is in execution
    this.tweens.killTweensOf(element);
    this.tweens.killTweensOf(this.warningText);

    //return to original pos
    element.setX(baseCenterX);
    this.warningText.setX(baseCenterX);

    this.warningText.setText(message);
    this.warningText.setAlpha(1);

    this.tweens.add({
      targets: element,
      x: baseCenterX + 10,
      duration: 50,
      yoyo: true,
      repeat: 3,
      onComplete: () => element.setX(baseCenterX),
    });

    this.tweens.add({
      targets: this.warningText,
      x: baseCenterX + 5,
      duration: 50,
      yoyo: true,
      repeat: 3,
      onComplete: () => this.warningText.setX(baseCenterX),
    });
  }
}
