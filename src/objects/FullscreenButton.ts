import Phaser from "phaser";
import { THEME_CONFIG } from "../constants/ThemeConfig";
import { drawToonPanel } from "../utils/PanelGraphics";

interface FullscreenButtonConfig {
  x: number;
  y: number;
  width?: number;
  height?: number;
  depth?: number;
}

export class FullscreenButton extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Graphics;
  private icon: Phaser.GameObjects.Graphics;
  private btnWidth: number;
  private btnHeight: number;
  private isHovered: boolean = false;

  constructor(scene: Phaser.Scene, config: FullscreenButtonConfig) {
    super(scene, config.x, config.y);

    this.btnWidth = config.width ?? 44;
    this.btnHeight = config.height ?? 38;

    this.bg = scene.add.graphics();
    this.icon = scene.add.graphics();
    this.add([this.bg, this.icon]);

    if (config.depth !== undefined) {
      this.setDepth(config.depth);
    }

    scene.add.existing(this);

    //hide cleanly on platforms that do not expose the Fullscreen API (e.g. iPhone Safari)
    if (!scene.scale.fullscreen.available) {
      this.setVisible(false);
      return;
    }

    this.drawButton();

    this.setSize(this.btnWidth, this.btnHeight);
    this.setInteractive({ useHandCursor: true });

    this.on("pointerover", () => {
      this.isHovered = true;
      this.drawButton();
    });

    this.on("pointerout", () => {
      this.isHovered = false;
      this.drawButton();
    });

    //pointerup aligns directly with native touchend/mouseup for mobile Fullscreen API gesture checks
    this.on("pointerup", () => {
      scene.scale.toggleFullscreen();
    });

    const handleFullscreenChange = () => {
      this.drawButton();
    };

    scene.scale.on(Phaser.Scale.Events.ENTER_FULLSCREEN, handleFullscreenChange);
    scene.scale.on(Phaser.Scale.Events.LEAVE_FULLSCREEN, handleFullscreenChange);

    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.scale.off(
        Phaser.Scale.Events.ENTER_FULLSCREEN,
        handleFullscreenChange,
      );
      scene.scale.off(
        Phaser.Scale.Events.LEAVE_FULLSCREEN,
        handleFullscreenChange,
      );
    });
  }

  private drawButton(): void {
    const { COLORS } = THEME_CONFIG;
    const isFullscreen = this.scene.scale.isFullscreen;
    const halfW = this.btnWidth / 2;
    const halfH = this.btnHeight / 2;

    this.bg.clear();
    drawToonPanel(this.bg, {
      x: -halfW,
      y: -halfH,
      width: this.btnWidth,
      height: this.btnHeight,
      radius: 10,
      borderColor: this.isHovered ? 0xffcc00 : COLORS.GOLD_METAL,
      borderWidth: 2,
      alpha: this.isHovered ? 0.96 : 0.88,
      showRivets: false,
      showShadow: true,
    });

    this.icon.clear();
    const strokeColor = this.isHovered ? 0xffcc00 : 0xf2e6cf;
    this.icon.lineStyle(2.4, strokeColor, 1);

    const outer = 8;
    const arm = 5;

    if (!isFullscreen) {
      //expand corners (enter fullscreen)
      //top-left
      this.icon.beginPath();
      this.icon.moveTo(-outer, -outer + arm);
      this.icon.lineTo(-outer, -outer);
      this.icon.lineTo(-outer + arm, -outer);

      //top-right
      this.icon.moveTo(outer - arm, -outer);
      this.icon.lineTo(outer, -outer);
      this.icon.lineTo(outer, -outer + arm);

      //bottom-right
      this.icon.moveTo(outer, outer - arm);
      this.icon.lineTo(outer, outer);
      this.icon.lineTo(outer - arm, outer);

      //bottom-left
      this.icon.moveTo(-outer + arm, outer);
      this.icon.lineTo(-outer, outer);
      this.icon.lineTo(-outer, outer - arm);
      this.icon.strokePath();
    } else {
      //exit fullscreen
      const inner = 3;

      //top-left
      this.icon.beginPath();
      this.icon.moveTo(-outer, -inner);
      this.icon.lineTo(-inner, -inner);
      this.icon.lineTo(-inner, -outer);

      //top-right
      this.icon.moveTo(inner, -outer);
      this.icon.lineTo(inner, -inner);
      this.icon.lineTo(outer, -inner);

      //bottom-right
      this.icon.moveTo(outer, inner);
      this.icon.lineTo(inner, inner);
      this.icon.lineTo(inner, outer);

      //bottom-left
      this.icon.moveTo(-inner, outer);
      this.icon.lineTo(-inner, inner);
      this.icon.lineTo(-outer, inner);
      this.icon.strokePath();
    }
  }
}
