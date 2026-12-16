import { LAYOUT_CONFIG } from "../constants/LayoutConfig";
import { applyHiDPICamera } from "../game/hiDpiCamera";
import { THEME_CONFIG } from "../constants/ThemeConfig";
import { TRANSLATIONS } from "../constants/Translations";
import { TUTORIAL_STEPS } from "../constants/TutorialScript";
import { EventBus } from "../events/EventBus";
import { GameEvent } from "../events/GameEvents";
import {
  TutorialEvent,
  type CameraFocusPayload,
  type ForceUIStepPayload,
} from "../events/TutorialEvents";
import { LanguageManager } from "../managers/language/LanguageManager";
import { ToonButton } from "../objects/ToonButton";
import { drawToonPanel } from "../utils/PanelGraphics";
import type { TutorialTranslations } from "../types/GameTypes";
import type { LayoutTargetCategory } from "../types/TutorialType";

export class TutorialUIScene extends Phaser.Scene {
  private currentStepIndex: number = 0;
  private translationText!: TutorialTranslations;

  private panelGraphics!: Phaser.GameObjects.Graphics;
  private dialogContainer!: Phaser.GameObjects.Container;
  private sectionLabelText!: Phaser.GameObjects.Text;
  private progressText!: Phaser.GameObjects.Text;
  private dialogText!: Phaser.GameObjects.Text;

  private nextBtn!: ToonButton;
  private tooltipHintText!: Phaser.GameObjects.Text;
  private clickZone!: Phaser.GameObjects.Zone;

  private layoutHandlers: Record<
    LayoutTargetCategory,
    (
      target: CameraFocusPayload | undefined,
      boxWidth: number,
      boxHeight: number,
    ) => { x: number; y: number }
  >;

  constructor() {
    super("TutorialUIScene");

    const { SCREEN, BATTLE } = LAYOUT_CONFIG;

    this.layoutHandlers = {
      DEFAULT: (_target, boxWidth, boxHeight) => ({
        x: SCREEN.CENTER_X - boxWidth / 2,
        y: SCREEN.CENTER_Y - boxHeight / 2,
      }),
      FIELD: (target, boxWidth, boxHeight) => {
        if (!target)
          return this.layoutHandlers.DEFAULT(target, boxWidth, boxHeight);

        //vertically center with the target, snapping to screen edges
        const desiredY = target.y - boxHeight / 2;
        return {
          x: target.x + 20,
          y: Phaser.Math.Clamp(desiredY, 30, SCREEN.HEIGHT - boxHeight - 30),
        };
      },
      HAND: (target, boxWidth, boxHeight) => {
        if (!target)
          return this.layoutHandlers.DEFAULT(target, boxWidth, boxHeight);

        const desiredX = target.x - boxWidth / 2;
        const desiredY = target.y - boxHeight - 70;

        return {
          x: Phaser.Math.Clamp(desiredX, 20, SCREEN.WIDTH - boxWidth - 20),
          y: Phaser.Math.Clamp(desiredY, 20, SCREEN.HEIGHT - boxHeight - 20),
        };
      },
      BUTTON: (target, boxWidth, boxHeight) => {
        if (!target)
          return this.layoutHandlers.DEFAULT(target, boxWidth, boxHeight);

        const btnWidth = BATTLE.PHASE_BUTTON.width;
        const btnHalfWidth = btnWidth / 2;

        const targetX =
          target.x > SCREEN.CENTER_X
            ? target.x - btnHalfWidth - boxWidth - 20
            : target.x + btnHalfWidth + 20;

        const desiredY = target.y - boxHeight / 2;

        return {
          x: targetX,
          y: Phaser.Math.Clamp(desiredY, 30, SCREEN.HEIGHT - boxHeight - 30),
        };
      },
      UI: (target, boxWidth, boxHeight) => {
        if (!target)
          return this.layoutHandlers.DEFAULT(target, boxWidth, boxHeight);

        //pos on the side opposite the focus
        const targetX =
          target.x < SCREEN.CENTER_X
            ? target.x + 200
            : target.x - boxWidth - 80;

        const desiredY = target.y - boxHeight / 2;
        return {
          x: targetX,
          y: Phaser.Math.Clamp(desiredY, 30, SCREEN.HEIGHT - boxHeight - 30),
        };
      },
    };
  }

  init() {
    this.currentStepIndex = 0;
  }

  create() {
    applyHiDPICamera(this);

    const lang = LanguageManager.getInstance().currentLang;
    this.translationText = TRANSLATIONS[lang].tutorial;

    this.scene.launch("TutorialBoardScene");
    this.scene.sendToBack("TutorialBoardScene");

    this.buildBaseUI();
    this.showCurrentStep();

    this.events.on(
      TutorialEvent.FORCE_UI_STEP,
      (payload: ForceUIStepPayload) => {
        const stepIndex = TUTORIAL_STEPS.findIndex(
          (step) => step.textKey == payload.targetTextKey,
        );

        if (stepIndex !== -1) {
          this.currentStepIndex = stepIndex;
          this.showCurrentStep();

          const currentStep = TUTORIAL_STEPS[this.currentStepIndex];
          this.scene
            .get("TutorialBoardScene")
            .events.emit(TutorialEvent.ADVANCE_DIALOG, {
              textKey: currentStep.textKey,
              targetId: currentStep.focusTarget?.id,
            });
        }
      },
    );
  }

  private buildBaseUI() {
    const { DEPTHS, FONTS } = THEME_CONFIG;
    this.dialogContainer = this.add.container(0, 0);
    this.dialogContainer.setDepth(DEPTHS.OVERLAY_ACTIVATION);

    this.panelGraphics = this.add.graphics();

    this.sectionLabelText = this.add
      .text(0, 0, "", {
        fontFamily: FONTS.FAMILY_PRIMARY,
        fontSize: "12px",
        fontStyle: "bold",
        color: THEME_CONFIG.COLORS.GOLD_PRIMARY,
        letterSpacing: 1.5,
      })
      .setOrigin(0, 0.5);

    this.progressText = this.add
      .text(0, 0, "", {
        fontFamily: FONTS.FAMILY_PRIMARY,
        fontSize: "12px",
        fontStyle: "bold",
        color: "#b8a47c",
      })
      .setOrigin(1, 0.5);

    this.dialogText = this.add.text(0, 0, "", {
      fontFamily: FONTS.FAMILY_PRIMARY,
      fontSize: "24px",
      fontStyle: "bold",
    });

    //advance btn (relative to container)
    this.nextBtn = new ToonButton(this, {
      x: 0,
      y: 0,
      text: this.translationText.next_btn,
      width: 150,
      height: 45,
      fontSize: "14px",
    }).on("pointerdown", () => this.advanceStep());

    //return to menu scene
    new ToonButton(this, {
      x: 1110,
      y: 40,
      text: this.translationText.skip_btn,
      width: 150,
      height: 45,
      fontSize: "15px",
      ...THEME_CONFIG.COMPONENTS.BUTTONS.SECONDARY,
    }).on("pointerdown", () => this.executeSkip());

    this.tooltipHintText = this.add
      .text(0, 0, "➔", {
        fontFamily: FONTS.FAMILY_PRIMARY,
        fontSize: "20px",
        color: THEME_CONFIG.COLORS.GOLD_GLOW,
      })
      .setOrigin(1, 1); //aligned to the bottom-right corner

    //invisble click zone to advance in TOOLTIP mode
    this.clickZone = this.add
      .zone(0, 0, 1, 1)
      .setOrigin(0)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        const step = TUTORIAL_STEPS[this.currentStepIndex];
        if (step.layoutMode === "TOOLTIP") this.advanceStep();
      });

    this.input.keyboard?.on("keydown-ENTER", () => {
      this.advanceStep();
    });
    this.input.keyboard?.on("keydown-SPACE", () => {
      this.advanceStep();
    });
    this.input.keyboard?.on("keydown-ESC", () => {
      this.executeSkip();
    });

    this.dialogContainer.add([
      this.panelGraphics,
      this.sectionLabelText,
      this.progressText,
      this.dialogText,
      this.nextBtn,
      this.tooltipHintText,
      this.clickZone,
    ]);
  }

  private showCurrentStep(): void {
    const step = TUTORIAL_STEPS[this.currentStepIndex];
    const isLastStep = this.currentStepIndex == TUTORIAL_STEPS.length - 1;
    const { ANIMATIONS } = THEME_CONFIG;

    const translatedText = this.translationText[
      step.textKey as Exclude<keyof TutorialTranslations, "sections">
    ];
    this.dialogText.setText(translatedText);
    this.sectionLabelText.setText(`• ${this.getSectionTitle(step.textKey)}`);
    this.progressText.setText(
      `${this.currentStepIndex + 1} / ${TUTORIAL_STEPS.length}`,
    );

    const mode = step.layoutMode || "NARRATIVE";

    let targetX: number = 0;
    let targetY: number = 0;

    if (mode == "NARRATIVE") {
      const coords = this.applyNarrativeLayout();
      this.nextBtn.setText(
        isLastStep
          ? this.translationText.finish_btn
          : this.translationText.next_btn,
      );
      targetX = coords.x;
      targetY = coords.y;
    } else {
      const coords = this.applyTooltipLayout(step.focusTarget);
      targetX = coords.x;
      targetY = coords.y;
    }

    //prevent UI interference on board camera
    if (!step.skipCameraSync) {
      if (mode == "NARRATIVE") {
        this.scene
          .get("TutorialBoardScene")
          .events.emit(TutorialEvent.RESET_CAMERA);
      } else {
        this.scene
          .get("TutorialBoardScene")
          .events.emit(TutorialEvent.FOCUS_CAMERA, step.focusTarget);
      }
    }

    this.tweens.killTweensOf(this.dialogContainer);

    this.dialogContainer.setY(targetY);

    this.dialogContainer.setX(targetX - 50);
    this.dialogContainer.setAlpha(0);

    this.tweens.add({
      targets: this.dialogContainer,
      x: targetX,
      alpha: 1,
      duration: ANIMATIONS.DURATIONS.BASE,
      ease: ANIMATIONS.EASING.SMOOTH,
    });
  }

  private getLayoutCategory(id?: string): LayoutTargetCategory {
    if (!id) return "DEFAULT";
    if (id.includes("FIELD")) return "FIELD";
    if (id.includes("HAND")) return "HAND";
    if (id.includes("BUTTON")) return "BUTTON";
    return "UI"; //for lp, mana, deck
  }

  private getSectionTitle(textKey: string): string {
    const s = this.translationText.sections;
    if (textKey === "step_1" || textKey === "step_1b") return s.intro;
    if (textKey === "step_2" || textKey === "step_3" || textKey === "step_4")
      return s.resources;
    if (textKey.startsWith("step_5")) return s.cards;
    if (textKey.startsWith("step_6")) return s.field;
    if (textKey.startsWith("step_7")) return s.phases;
    if (textKey.startsWith("step_16") || textKey === "step_17") return s.combat;
    if (textKey === "step_18") return s.complete;
    return s.practice;
  }

  private applyNarrativeLayout(): { x: number; y: number } {
    const { SCREEN } = LAYOUT_CONFIG;
    const step = TUTORIAL_STEPS[this.currentStepIndex];
    const hasButton = !step.requireAction;

    //narrower centered width so the dialog never overlaps the player LP avatar or mana orb
    const boxWidth = 740;
    const headerHeight = 36;

    //return to original scale
    this.nextBtn.setScale(1);

    //text and visible config
    this.dialogText.setOrigin(0, 0);
    this.dialogText.setStyle({
      fontSize: "19px",
      wordWrap: { width: hasButton ? boxWidth - 230 : boxWidth - 56 },
      lineSpacing: 6,
      align: "left",
    });
    this.dialogText.setPosition(28, headerHeight + 14);
    this.dialogText.updateText();

    const boxHeight = Math.max(134, headerHeight + this.dialogText.height + 34);

    this.sectionLabelText.setPosition(28, 20);
    this.progressText.setPosition(boxWidth - 24, 20);

    //disable and set invisible (nextbtn) to lock dialog for user action
    if (step.requireAction) {
      this.nextBtn.setVisible(false);
    } else {
      this.nextBtn.setVisible(true);
      this.nextBtn.setPosition(
        boxWidth - 96,
        headerHeight + (boxHeight - headerHeight) / 2,
      );
    }

    this.tooltipHintText.setVisible(false);
    this.clickZone.disableInteractive();

    this.drawPanelBackground(boxWidth, boxHeight, headerHeight);

    return {
      x: Math.round((SCREEN.WIDTH - boxWidth) / 2),
      y: SCREEN.HEIGHT - boxHeight - 34,
    };
  }

  private applyTooltipLayout(focusTarget?: CameraFocusPayload): {
    x: number;
    y: number;
  } {
    const step = TUTORIAL_STEPS[this.currentStepIndex];
    const hasButton = !step.requireAction;
    const boxWidth = 360;
    const headerHeight = 34;

    this.dialogText.setOrigin(0, 0);
    this.dialogText.setStyle({
      fontSize: "16px",
      wordWrap: { width: boxWidth - 44 },
      lineSpacing: 4,
    });
    this.dialogText.setPosition(22, headerHeight + 12);
    this.dialogText.updateText();

    //dynamic height based on step text + header + comfortable button padding
    const textHeight = this.dialogText.height;
    const boxHeight = hasButton
      ? headerHeight + textHeight + 68
      : headerHeight + textHeight + 34;

    this.sectionLabelText.setPosition(22, 19);
    this.progressText.setPosition(boxWidth - 20, 19);

    this.tooltipHintText.setVisible(false);
    this.clickZone.disableInteractive();

    //requireAction blocks click zone (lock dialog for user action)
    if (step.requireAction) {
      this.nextBtn.setVisible(false);
    } else {
      this.nextBtn.setVisible(true);
      this.nextBtn.setText(this.translationText.next_btn);

      this.nextBtn.setScale(0.72);
      this.nextBtn.setPosition(boxWidth - 72, boxHeight - 28);
    }

    this.drawPanelBackground(boxWidth, boxHeight, headerHeight);

    const category = this.getLayoutCategory(focusTarget?.id[0]);
    const { x, y } = this.layoutHandlers[category](
      focusTarget,
      boxWidth,
      boxHeight,
    );

    return { x, y };
  }

  private drawPanelBackground(
    width: number,
    height: number,
    headerHeight: number = 34,
  ): void {
    const { COLORS } = THEME_CONFIG;

    //need clear to solve button bug
    this.panelGraphics.clear();

    drawToonPanel(this.panelGraphics, {
      x: 0,
      y: 0,
      width,
      height,
      radius: 16,
      borderColor: COLORS.GOLD_METAL,
      borderWidth: 3.5,
      alpha: 0.96,
      showRivets: width >= 300,
    });

    //subtle divider below section header & step counter
    this.panelGraphics.lineStyle(1, COLORS.GOLD_METAL, 0.28);
    this.panelGraphics.lineBetween(20, headerHeight, width - 20, headerHeight);
  }

  private advanceStep(): void {
    const currentStep = TUTORIAL_STEPS[this.currentStepIndex];

    if (currentStep.requireAction) return; //block advance dialog click

    if (currentStep.textKey === "step_18") {
      this.scene
        .get("TutorialBoardScene")
        .events.emit(TutorialEvent.TUTORIAL_COMPLETE);
      return;
    }

    if (this.currentStepIndex < TUTORIAL_STEPS.length - 1) {
      this.currentStepIndex++;
      this.showCurrentStep();

      const nextStep = TUTORIAL_STEPS[this.currentStepIndex];

      this.scene
        .get("TutorialBoardScene")
        .events.emit(TutorialEvent.ADVANCE_DIALOG, {
          textKey: nextStep.textKey,
          targetId: nextStep.focusTarget?.id,
        });
    }
  }

  private executeSkip(): void {
    this.cameras.main.fadeOut(500, 0, 0, 0);

    this.cameras.main.once("camerafadeoutcomplete", () => {
      this.scene.stop("TutorialBoardScene");
      this.scene.stop("TutorialUIScene");
      EventBus.emit(GameEvent.RETURN_TO_MENU, {});
    });
  }
}
