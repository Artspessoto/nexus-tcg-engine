import Phaser from "phaser";
import { LAYOUT_CONFIG } from "../constants/LayoutConfig";
import { THEME_CONFIG } from "../constants/ThemeConfig";
import type { BattleTranslations, GameSide } from "../types/GameTypes";
import { playHitSparkEffect } from "../utils/BattleVfx";
import { drawToonPanel } from "../utils/PanelGraphics";
import { ToonButton } from "./ToonButton";

export type CoinSide = "HEADS" | "TAILS";

export type CoinFlipStrings = BattleTranslations["coin_flip"];

export function flipCoin(randomValue: number = Math.random()): CoinSide {
  return randomValue < 0.5 ? "HEADS" : "TAILS";
}

export function resolveCoinFlip(
  playerChoice: CoinSide,
  result: CoinSide,
): GameSide {
  return playerChoice === result ? "PLAYER" : "OPPONENT";
}

export class CoinFlipModal extends Phaser.GameObjects.Container {
  private readonly strings: CoinFlipStrings;
  private readonly onComplete: (winnerSide: GameSide) => void;

  private readonly backdrop: Phaser.GameObjects.Rectangle;
  private readonly subtitleText: Phaser.GameObjects.Text;
  private readonly coinContainer: Phaser.GameObjects.Container;
  private readonly coinGraphics: Phaser.GameObjects.Graphics;
  private readonly coinSymbolText: Phaser.GameObjects.Text;
  private readonly coinLabelText: Phaser.GameObjects.Text;
  private readonly headsButton: ToonButton;
  private readonly tailsButton: ToonButton;

  private readonly coinBaseY: number = 2;
  private isFlipping: boolean = false;

  constructor(
    scene: Phaser.Scene,
    strings: CoinFlipStrings,
    onComplete: (winnerSide: GameSide) => void,
  ) {
    const { SCREEN } = LAYOUT_CONFIG;
    const { COLORS, FONTS, COMPONENTS, DEPTHS, ANIMATIONS } = THEME_CONFIG;

    super(scene, SCREEN.CENTER_X, SCREEN.CENTER_Y);

    this.strings = strings;
    this.onComplete = onComplete;

    this.setDepth(DEPTHS.OVERLAY_BANNER);

    //interactive dark backdrop blocking clicks on the board while coin flip is active
    this.backdrop = scene.add
      .rectangle(0, 0, SCREEN.WIDTH, SCREEN.HEIGHT, COLORS.OVERLAY_BLACK, 0.72)
      .setInteractive();

    const panelWidth = 540;
    const panelHeight = 360;
    const halfW = panelWidth / 2;
    const halfH = panelHeight / 2;

    const panel = scene.add.graphics();
    drawToonPanel(panel, {
      x: -halfW,
      y: -halfH,
      width: panelWidth,
      height: panelHeight,
      radius: 16,
      borderColor: COLORS.GOLD_METAL,
      borderWidth: 4,
      alpha: 0.98,
    });

    const titleText = scene.add
      .text(0, -halfH + 42, strings.title, {
        fontSize: "30px",
        fontFamily: FONTS.FAMILY_DISPLAY,
        color: COLORS.GOLD_PRIMARY,
        stroke: "#000000",
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    this.subtitleText = scene.add
      .text(0, -halfH + 80, strings.subtitle, {
        fontSize: "15px",
        fontFamily: FONTS.FAMILY_PRIMARY,
        fontStyle: "bold",
        color: "#e6dfd3",
        align: "center",
        wordWrap: { width: panelWidth - 64 },
      })
      .setOrigin(0.5);

    //metallic coin container
    this.coinContainer = scene.add.container(0, this.coinBaseY);
    this.coinGraphics = scene.add.graphics();
    this.coinSymbolText = scene.add
      .text(0, -10, "⚔", {
        fontSize: "36px",
        fontFamily: FONTS.FAMILY_DISPLAY,
        color: "#4D2600",
      })
      .setOrigin(0.5);

    this.coinLabelText = scene.add
      .text(0, 26, strings.heads, {
        fontSize: "14px",
        fontFamily: FONTS.FAMILY_DISPLAY,
        color: "#4D2600",
      })
      .setOrigin(0.5);

    this.coinContainer.add([
      this.coinGraphics,
      this.coinSymbolText,
      this.coinLabelText,
    ]);
    this.renderCoinFace("HEADS");

    //choice buttons
    const buttonY = halfH - 54;
    const btnWidth = 170;
    const btnHeight = 52;
    const btnGap = 28;

    this.headsButton = new ToonButton(scene, {
      x: -(btnWidth / 2 + btnGap / 2),
      y: buttonY,
      width: btnWidth,
      height: btnHeight,
      text: strings.heads,
      fontSize: "18px",
      ...COMPONENTS.BUTTONS.PRIMARY,
    });

    this.tailsButton = new ToonButton(scene, {
      x: btnWidth / 2 + btnGap / 2,
      y: buttonY,
      width: btnWidth,
      height: btnHeight,
      text: strings.tails,
      fontSize: "18px",
      ...COMPONENTS.BUTTONS.PRIMARY,
    });

    this.headsButton.on("pointerdown", () => this.handlePlayerChoice("HEADS"));
    this.tailsButton.on("pointerdown", () => this.handlePlayerChoice("TAILS"));

    this.add([
      this.backdrop,
      panel,
      titleText,
      this.subtitleText,
      this.coinContainer,
      this.headsButton,
      this.tailsButton,
    ]);

    scene.add.existing(this);

    //start animation
    this.setAlpha(0);
    this.setScale(0.92);
    scene.tweens.add({
      targets: this,
      alpha: 1,
      scale: 1,
      duration: ANIMATIONS.DURATIONS.MEDIUM_FAST,
      ease: ANIMATIONS.EASING.SPRING,
    });
  }

  private renderCoinFace(side: CoinSide, rimColor?: number): void {
    const isHeads = side === "HEADS";
    const outerRadius = 56;
    const innerRadius = 46;

    this.coinGraphics.clear();

    this.coinGraphics.fillStyle(rimColor ?? (isHeads ? 0x996600 : 0x7a5200), 1);
    this.coinGraphics.fillCircle(0, 0, outerRadius);

    // Main coin body
    this.coinGraphics.fillStyle(isHeads ? 0xffcc00 : 0xe6b800, 1);
    this.coinGraphics.fillCircle(0, 0, innerRadius + 4);

    // Inner engraved ring
    this.coinGraphics.lineStyle(3, 0xfff3b0, 0.9);
    this.coinGraphics.strokeCircle(0, 0, innerRadius - 3);

    this.coinSymbolText.setText(isHeads ? "⚔" : "♛");
    this.coinLabelText.setText(
      isHeads ? this.strings.heads : this.strings.tails,
    );
  }

  private handlePlayerChoice(choice: CoinSide): void {
    if (this.isFlipping) return;
    this.isFlipping = true;

    this.headsButton.disableInteractive();
    this.tailsButton.disableInteractive();

    const { DURATIONS } = THEME_CONFIG.ANIMATIONS;

    this.scene.tweens.add({
      targets: [this.headsButton, this.tailsButton],
      alpha: 0,
      duration: DURATIONS.VERY_FAST,
      onComplete: () => {
        this.headsButton.setVisible(false);
        this.tailsButton.setVisible(false);
      },
    });

    this.subtitleText.setText(this.strings.flipping);

    const result = flipCoin();
    const winner = resolveCoinFlip(choice, result);

    this.animateCoinFlip(result, winner);
  }

  private animateCoinFlip(result: CoinSide, winner: GameSide): void {
    const { EASING } = THEME_CONFIG.ANIMATIONS;
    const totalFlips = 6;
    const singleFlipDuration = 140;
    const totalDuration = totalFlips * singleFlipDuration;

    // Vertical toss arc synchronized with the horizontal spins
    this.scene.tweens.add({
      targets: this.coinContainer,
      y: this.coinBaseY - 68,
      duration: totalDuration / 2,
      ease: EASING.SMOOTH,
      yoyo: true,
    });

    const runSpinStep = (step: number, currentFace: CoinSide): void => {
      const nextFace: CoinSide =
        step === totalFlips - 1
          ? result
          : currentFace === "HEADS"
            ? "TAILS"
            : "HEADS";

      this.scene.tweens.add({
        targets: this.coinContainer,
        scaleX: 0,
        duration: singleFlipDuration / 2,
        ease: "Sine.easeIn",
        onComplete: () => {
          this.renderCoinFace(nextFace);

          this.scene.tweens.add({
            targets: this.coinContainer,
            scaleX: 1,
            duration: singleFlipDuration / 2,
            ease: "Sine.easeOut",
            onComplete: () => {
              if (step + 1 < totalFlips) {
                runSpinStep(step + 1, nextFace);
              } else {
                this.revealResult(result, winner);
              }
            },
          });
        },
      });
    };

    runSpinStep(0, "HEADS");
  }

  private revealResult(result: CoinSide, winner: GameSide): void {
    const { COLORS, FONTS, ANIMATIONS } = THEME_CONFIG;
    const isPlayerWinner = winner === "PLAYER";

    this.renderCoinFace(result, isPlayerWinner ? 0x4dff4d : 0xff4d4d);

    // Reuse BattleVfx golden spark burst at coin world position
    playHitSparkEffect(this.scene, this.x, this.y + this.coinBaseY);

    const { LIGHT } = ANIMATIONS.SHAKES;
    this.scene.cameras.main.shake(LIGHT.duration, LIGHT.intensity);

    this.scene.tweens.add({
      targets: this.coinContainer,
      scale: 1.15,
      duration: ANIMATIONS.DURATIONS.FAST,
      ease: ANIMATIONS.EASING.SPRING,
    });

    const resultLabel = isPlayerWinner
      ? this.strings.player_starts
      : this.strings.opponent_starts;
    const resultColor = isPlayerWinner ? COLORS.LP_HEAL : COLORS.LP_DAMAGE;

    const resultText = this.scene.add
      .text(0, 118, resultLabel, {
        fontSize: "26px",
        fontFamily: FONTS.FAMILY_DISPLAY,
        color: resultColor,
        stroke: "#000000",
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setScale(0.6)
      .setAlpha(0);

    this.add(resultText);

    this.scene.tweens.add({
      targets: resultText,
      scale: 1,
      alpha: 1,
      duration: ANIMATIONS.DURATIONS.MEDIUM_FAST,
      ease: ANIMATIONS.EASING.SPRING,
    });

    this.scene.time.delayedCall(ANIMATIONS.DURATIONS.VERY_SLOW, () => {
      this.scene.tweens.add({
        targets: this,
        alpha: 0,
        duration: ANIMATIONS.DURATIONS.MEDIUM_FAST,
        onComplete: () => {
          this.destroy();
          this.onComplete(winner);
        },
      });
    });
  }
}
