import Phaser from "phaser";
import { THEME_CONFIG } from "../constants/ThemeConfig";
import { adjustHexColor } from "../utils/PanelGraphics";

export interface ButtonConfig {
  x: number;
  y: number;
  text: string;
  icon?: string;
  width?: number;
  height?: number;
  color?: number;
  fontSize?: string;
  hoverColor?: number;
  textColor?: string;
  fontFamily?: string;
  borderWidth?: number;
  borderColor?: number;
  headerText?: string;
  headerFontSize?: string;
  alpha?: number; // 0 = invisible, 1 = solid, 0.5 = 50% transparent
}

export class ToonButton extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  private headerLabel!: Phaser.GameObjects.Text;
  private iconImage?: Phaser.GameObjects.Image;
  private config: Required<ButtonConfig>;
  private isHovered: boolean = false;
  private isPressed: boolean = false;
  private baseLabelY: number = 0;
  private baseHeaderY: number = -14;

  constructor(scene: Phaser.Scene, config: ButtonConfig) {
    //container position
    super(scene, config.x, config.y);

    const baseColor = config.color ?? 0xffc815;
    const defaultHover =
      config.hoverColor ?? adjustHexColor(baseColor, 1.15);

    this.config = {
      width: 250,
      height: 60,
      color: baseColor,
      hoverColor: defaultHover,
      textColor: "#1f1400",
      fontSize: "20px",
      fontFamily: THEME_CONFIG.FONTS.FAMILY_DISPLAY,
      icon: "",
      borderWidth: 3,
      borderColor: 0x1a1205,
      alpha: 1,
      headerFontSize: "",
      headerText: "",
      ...config,
    };

    if (
      config.color !== undefined &&
      config.hoverColor === undefined
    ) {
      this.config.hoverColor = adjustHexColor(config.color, 1.18);
    }

    //background
    this.bg = scene.add.graphics();

    const bevelOffset = this.config.alpha > 0 ? -2 : 0;
    this.baseLabelY = config.headerText ? 8 : bevelOffset;
    this.baseHeaderY = -15;

    const isDisplayFont =
      this.config.fontFamily === THEME_CONFIG.FONTS.FAMILY_DISPLAY;

    //text
    this.label = scene.add
      .text(0, this.baseLabelY, this.config.text, {
        fontSize: this.config.fontSize,
        color: this.config.textColor,
        fontFamily: this.config.fontFamily,
        fontStyle: isDisplayFont ? "normal" : "bold",
        letterSpacing: 1,
        resolution: 2,
      })
      .setOrigin(0.5);

    if (this.isLightColor(this.config.textColor)) {
      this.label.setShadow(0, 2, "#000000", 2, false, true);
    }

    this.adjustTextScale();

    //add into container
    this.add([this.bg, this.label]);

    if (config.headerText) {
      this.headerLabel = scene.add
        .text(0, this.baseHeaderY, config.headerText.toUpperCase(), {
          fontSize: config.headerFontSize || "11px",
          color: this.config.textColor,
          fontFamily: THEME_CONFIG.FONTS.FAMILY_PRIMARY,
          fontStyle: "bold",
          letterSpacing: 1,
          resolution: 2,
        })
        .setOrigin(0.5)
        .setAlpha(0.85);
      this.add(this.headerLabel);
    }

    if (this.config.icon) {
      this.iconImage = this.scene.add.image(0, bevelOffset, this.config.icon);

      const imgHeight = this.iconImage.height || 32;
      const iconScale = (this.config.height * 0.72) / imgHeight;
      this.iconImage.setScale(iconScale);

      this.add(this.iconImage);
      this.label.setVisible(false);
    }

    this.drawBackground(this.config.color, false);

    const hitArea = new Phaser.Geom.Rectangle(
      -this.config.width / 2,
      -this.config.height / 2,
      this.config.width,
      this.config.height,
    );
    this.setInteractive(hitArea, Phaser.Geom.Rectangle.Contains);

    this.input!.cursor = "pointer";

    this.on("pointerover", () => {
      this.isHovered = true;
      this.drawBackground(this.getActiveHoverColor(), this.isPressed);
    });
    this.on("pointerout", () => {
      this.isHovered = false;
      this.isPressed = false;
      this.applyPressOffset(false);
      this.drawBackground(this.config.color, false);
    });
    this.on("pointerdown", () => {
      this.isPressed = true;
      this.applyPressOffset(true);
      this.drawBackground(this.getActiveHoverColor(), true);
    });
    this.on("pointerup", () => {
      this.isPressed = false;
      this.applyPressOffset(false);
      this.drawBackground(
        this.isHovered ? this.getActiveHoverColor() : this.config.color,
        false,
      );
    });

    scene.add.existing(this);
  }

  private isLightColor(hex: string): boolean {
    const normalized = hex.replace("#", "").trim();
    if (normalized.length === 3) {
      const r = parseInt(normalized[0] + normalized[0], 16);
      const g = parseInt(normalized[1] + normalized[1], 16);
      const b = parseInt(normalized[2] + normalized[2], 16);
      return r * 0.299 + g * 0.587 + b * 0.114 > 140;
    }
    if (normalized.length === 6) {
      const r = parseInt(normalized.slice(0, 2), 16);
      const g = parseInt(normalized.slice(2, 4), 16);
      const b = parseInt(normalized.slice(4, 6), 16);
      return r * 0.299 + g * 0.587 + b * 0.114 > 140;
    }
    return false;
  }

  private getActiveHoverColor(): number {
    if (
      this.config.hoverColor !== undefined &&
      this.config.hoverColor !== this.config.color
    ) {
      return this.config.hoverColor;
    }
    return adjustHexColor(this.config.color, 1.18);
  }

  private applyPressOffset(pressed: boolean): void {
    if (this.config.alpha <= 0) return;
    const delta = pressed ? 3 : 0;
    this.label.setY(this.baseLabelY + delta);
    if (this.headerLabel) {
      this.headerLabel.setY(this.baseHeaderY + delta);
    }
    if (this.iconImage) {
      this.iconImage.setY(-2 + delta);
    }
  }

  private drawBackground(color: number, pressed: boolean = false): void {
    this.bg.clear();

    if (this.config.alpha <= 0) return;

    const w = this.config.width;
    const h = this.config.height;
    const halfW = w / 2;
    const halfH = h / 2;
    const radius = Math.min(12, Math.floor(h / 3));
    const borderWidth = this.config.borderWidth ?? 3;
    const borderColor = this.config.borderColor ?? 0x1a1205;
    const alpha = this.config.alpha;
    const bevelDepth = Math.max(4, Math.min(6, Math.round(h * 0.1)));
    const pressY = pressed ? Math.ceil(bevelDepth * 0.5) : 0;

    //drop shadow
    this.bg.fillStyle(0x000000, 0.42 * alpha);
    this.bg.fillRoundedRect(-halfW, -halfH + 4, w, h, radius);

    //3d bottom lip (darker shade of button fill)
    const lipColor = adjustHexColor(color, 0.58);
    this.bg.fillStyle(lipColor, alpha);
    this.bg.fillRoundedRect(-halfW, -halfH + pressY, w, h - pressY, radius);

    //main raised face (clean flat 3D, no glossy stripe)
    const faceHeight = Math.max(8, h - bevelDepth);
    this.bg.fillStyle(color, alpha);
    this.bg.fillRoundedRect(-halfW, -halfH + pressY, w, faceHeight, radius);

    //outer dark contour when border itself is bright/metallic
    if (borderColor !== 0x000000 && borderColor !== 0x1a1205) {
      this.bg.lineStyle(borderWidth + 2, 0x0c0907, 0.85 * alpha);
      this.bg.strokeRoundedRect(-halfW, -halfH + pressY, w, h - pressY, radius);
    }

    //main toon border
    this.bg.lineStyle(borderWidth, borderColor, alpha);
    this.bg.strokeRoundedRect(-halfW, -halfH + pressY, w, h - pressY, radius);
  }

  public setText(newText: string): void {
    this.label.setText(newText);
    this.adjustTextScale();
  }

  public setHeaderText(text: string): void {
    if (!this.headerLabel) {
      this.headerLabel = this.scene.add
        .text(0, this.baseHeaderY, text.toUpperCase(), {
          fontSize: "11px",
          color: this.config.textColor,
          fontFamily: THEME_CONFIG.FONTS.FAMILY_PRIMARY,
          fontStyle: "bold",
          letterSpacing: 1,
        })
        .setOrigin(0.5)
        .setAlpha(0.85);

      this.add(this.headerLabel);

      this.baseLabelY = 8;
      this.applyPressOffset(this.isPressed);
    } else {
      this.headerLabel.setText(text.toUpperCase());
    }
  }

  public setButtonColor(color: number, borderColor?: number): void {
    this.config.color = color;
    this.config.hoverColor = adjustHexColor(color, 1.25);
    if (borderColor !== undefined) {
      this.config.borderColor = borderColor;
    }
    this.isPressed = false;
    this.applyPressOffset(false);
    this.drawBackground(color, false);
  }

  public updatePhase(
    turn: string,
    phaseText: string,
    color?: number,
    borderColor?: number,
    textColor?: string,
  ): void {
    this.config.alpha = 1;

    this.label.setAlpha(1);
    if (this.headerLabel) {
      this.headerLabel.setAlpha(0.85);
    }

    if (textColor) {
      this.config.textColor = textColor;
      this.label.setColor(textColor);
      if (this.headerLabel) {
        this.headerLabel.setColor(textColor);
      }
    }

    this.setHeaderText(turn);
    this.setText(phaseText.toUpperCase());

    if (color !== undefined) {
      this.setButtonColor(color, borderColor);
    }
  }

  public setDisabledState(text: string, color: number = 0x211c18): void {
    this.disableInteractive();
    this.isHovered = false;
    this.isPressed = false;
    this.applyPressOffset(false);
    this.config.color = color;
    this.config.borderColor = 0x595044;
    this.config.alpha = 0.78;
    this.label.setColor("#aaaaaa");
    if (this.headerLabel) this.headerLabel.setColor("#aaaaaa");
    this.setText(text.toUpperCase());
    this.drawBackground(this.config.color, false);

    this.label.setAlpha(0.55);
    if (this.headerLabel) this.headerLabel.setAlpha(0.55);
  }

  private adjustTextScale(): void {
    this.label.setScale(1);

    const padding = 22; //margin 11 for each side
    const maxWidth = this.config.width - padding;

    if (this.label.displayWidth > maxWidth) {
      const scaleFactor = maxWidth / this.label.displayWidth;
      this.label.setScale(scaleFactor);
    }
  }
}
