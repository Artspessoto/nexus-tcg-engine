import { LAYOUT_CONFIG } from "../constants/LayoutConfig";
import { THEME_CONFIG } from "../constants/ThemeConfig";
import { drawToonPanel } from "../utils/PanelGraphics";
import type { GameSide } from "../types/GameTypes";

export interface PlayerStatsViewConfig {
  scene: Phaser.Scene;
  initialLP: number;
  initialMana: number;
  playerName: string;
  side: GameSide;
}

export class PlayerStatsView {
  private scene: Phaser.Scene;
  private side: GameSide;
  private maxLP: number;

  public lpContainer: Phaser.GameObjects.Container;
  private lpText!: Phaser.GameObjects.Text;
  private lpBarFill!: Phaser.GameObjects.Graphics;
  private readonly lpBarBounds = { x: 112, y: 88, width: 120, height: 12 };

  public manaContainer: Phaser.GameObjects.Container;
  private manaText!: Phaser.GameObjects.Text;
  private manaIcon!: Phaser.GameObjects.Image;
  private manaAura!: Phaser.GameObjects.Image;

  private avatarImage?: Phaser.GameObjects.Image;

  constructor(config: PlayerStatsViewConfig) {
    this.scene = config.scene;
    this.maxLP = config.initialLP;
    this.side = config.side;

    this.lpContainer = this.buildLPBar(
      config.side,
      config.playerName,
      config.initialLP,
    );

    this.manaContainer = this.buildManaDisplay(config.side, config.initialMana);
  }

  private buildLPBar(
    side: GameSide,
    playerName: string,
    initialLP: number,
  ): Phaser.GameObjects.Container {
    const { HEIGHT, RADIUS, WIDTH, Y_OPPONENT, Y_PLAYER, X } =
      LAYOUT_CONFIG.UI.LP_BAR;
    const { COLORS } = THEME_CONFIG;

    const yPos = side == "PLAYER" ? Y_PLAYER : Y_OPPONENT;
    const container = this.scene.add.container(X, yPos);

    const bg = this.scene.add.graphics();
    drawToonPanel(bg, {
      x: 0,
      y: 0,
      width: WIDTH,
      height: HEIGHT,
      radius: RADIUS,
      borderColor: COLORS.GOLD_METAL,
      borderWidth: 2.5,
      alpha: 0.94,
    });

    // LP bar track background
    const { x: barX, y: barY, width: barW, height: barH } = this.lpBarBounds;
    bg.fillStyle(0x0c0a09, 0.95);
    bg.fillRoundedRect(barX, barY, barW, barH, 6);
    bg.lineStyle(1.5, 0x544a3b, 0.9);
    bg.strokeRoundedRect(barX, barY, barW, barH, 6);

    this.lpBarFill = this.scene.add.graphics();
    this.drawLPBarFill(initialLP);

    const nameText = this.scene.add
      .text(0, 0, playerName, {
        fontFamily: THEME_CONFIG.FONTS.FAMILY_PRIMARY,
        fontSize: "16px",
        fontStyle: "bold",
        color: "#EAEAEA",
        resolution: 2,
      })
      .setOrigin(0.0);

    const labelLP = this.scene.add
      .text(0, 0, "LP", {
        fontFamily: THEME_CONFIG.FONTS.FAMILY_DISPLAY,
        fontSize: "18px",
        color: COLORS.GOLD_GLOW,
        resolution: 2,
      })
      .setOrigin(0, 0.5);

    const textStyle = {
      fontFamily: THEME_CONFIG.FONTS.FAMILY_DISPLAY,
      fontSize: "34px",
      color: COLORS.GOLD_GLOW,
      resolution: 2,
    };

    this.lpText = this.scene.add
      .text(0, 0, `${initialLP}`, textStyle)
      .setOrigin(0, 0.5)
      .setShadow(2, 2, "#000000", 4, true, false);

    const elementsToRender: Phaser.GameObjects.GameObject[] = [
      bg,
      this.lpBarFill,
      nameText,
      labelLP,
      this.lpText,
    ];

    nameText.setPosition(112, 14);
    labelLP.setPosition(112, 54);
    this.lpText.setPosition(144, 54);

    const isNPC = this.side == "OPPONENT";
    const defaultAvatarTexture = isNPC ? "enemy_face_1" : "player_face_1";
    const avatarSize = 104;

    this.avatarImage = this.scene.add
      .image(56, HEIGHT / 2, "avatars_profile", defaultAvatarTexture)
      .setOrigin(0.5, 0.5)
      .setDisplaySize(avatarSize, avatarSize);

    elementsToRender.push(this.avatarImage);

    container.add(elementsToRender);

    return container;
  }

  private buildManaDisplay(
    side: GameSide,
    initialMana: number,
  ): Phaser.GameObjects.Container {
    const { DEPTHS, FONTS } = THEME_CONFIG;
    const position = LAYOUT_CONFIG.UI.MANA[side];
    const container = this.scene.add
      .container(position.x, position.y)
      .setDepth(0);

    this.manaAura = this.scene.add
      .image(0, 0, "battle_ui", "mana_icon")
      .setScale(0.5)
      .setAlpha(0)
      .setTint(0xffffff)
      .setDepth(DEPTHS.UI_BASE - 1);

    this.manaIcon = this.scene.add
      .image(0, 0, "battle_ui", "mana_icon")
      .setScale(0.4)
      .setDepth(DEPTHS.UI_BASE);

    this.manaText = this.scene.add
      .text(
        this.manaAura.x,
        this.manaAura.y,
        `${initialMana}`,
        FONTS.STYLES.MANA_DISPLAY,
      )
      .setOrigin(0.5)
      .setDepth(DEPTHS.UI_BASE + 1);

    container.add([this.manaIcon, this.manaAura, this.manaText]);

    return container;
  }

  public animateLPChange(amount: number, startLP: number, targetLP: number) {
    const { ANIMATIONS } = THEME_CONFIG;
    const isDamage = amount < 0;

    if (isDamage) this.setAvatarFace(4);

    this.animateLPImpact(amount);

    const lpCounter = { value: startLP };

    this.scene.tweens.add({
      targets: lpCounter,
      value: targetLP,
      duration: ANIMATIONS.DURATIONS.VERY_SLOW,
      ease: ANIMATIONS.EASING.SMOOTH,
      onUpdate: () => {
        const currentValue = Math.floor(lpCounter.value);
        this.lpText.setText(currentValue.toString());
        this.drawLPBarFill(currentValue);
      },
      onComplete: () => {
        this.drawLPBarFill(targetLP);
        this.updateAvatarExpression(targetLP);
      },
    });
  }

  private drawLPBarFill(currentLP: number): void {
    if (!this.lpBarFill) return;
    const { x, y, width, height } = this.lpBarBounds;
    const ratio = Phaser.Math.Clamp(currentLP / this.maxLP, 0, 1);

    this.lpBarFill.clear();
    if (ratio <= 0) return;

    const fillColor =
      ratio > 0.6 ? 0x4cd964 : ratio > 0.3 ? 0xf5a623 : 0xff4d4d;
    const innerPad = 2;
    const fillW = Math.max(6, (width - innerPad * 2) * ratio);
    const fillH = height - innerPad * 2;

    this.lpBarFill.fillStyle(fillColor, 1);
    this.lpBarFill.fillRoundedRect(
      x + innerPad,
      y + innerPad,
      fillW,
      fillH,
      4,
    );
  }

  public animateManaChange(amount: number) {
    const { ANIMATIONS } = THEME_CONFIG;

    this.manaText.setText(`${amount}`);

    this.scene.tweens.add({
      targets: this.manaAura,
      alpha: { from: 0.8, to: 0 },
      scale: { from: 0.5, to: 0.8 }, //shock wave effect
      duration: ANIMATIONS.DURATIONS.BASE,
      ease: ANIMATIONS.EASING.SMOOTH,
      onComplete: () => {
        this.manaAura.setScale(0.5).setAlpha(0);
      },
    });
  }

  private animateLPImpact(amount: number) {
    const { COLORS, ANIMATIONS } = THEME_CONFIG;
    const isDamage = amount < 0; //take dmg is negative value
    const impactColor = isDamage ? COLORS.LP_DAMAGE : COLORS.LP_HEAL;

    this.lpText.setColor(impactColor);

    this.scene.tweens.add({
      targets: this.lpText,
      scale: 1.4,
      duration: ANIMATIONS.DURATIONS.VERY_FAST,
      yoyo: true,
      ease: ANIMATIONS.EASING.SPRING,
      onComplete: () => {
        this.lpText.setColor(COLORS.GOLD_GLOW);
        this.lpText.setScale(1);
      },
    });

    if (isDamage) {
      this.scene.cameras.main.shake(
        ANIMATIONS.SHAKES.STRONG.duration,
        ANIMATIONS.SHAKES.STRONG.intensity,
      );
    }
  }

  private setAvatarFace(faceNumber: number): void {
    if (!this.avatarImage) return;

    const prefix = this.side === "PLAYER" ? "player_face" : "enemy_face";
    this.avatarImage.setTexture("avatars_profile", `${prefix}_${faceNumber}`);
  }

  private updateAvatarExpression(currentLP: number): void {
    const healthPercent = Math.max(0, currentLP / this.maxLP);

    if (healthPercent == 0) {
      this.setAvatarFace(3);
    }
    if (healthPercent <= 0.3) {
      this.setAvatarFace(3);
    } else if (healthPercent <= 0.7) {
      this.setAvatarFace(5);
    } else {
      this.setAvatarFace(1);
    }
  }

  public setVictoryExpression(): void {
    this.setAvatarFace(2);
  }
}
