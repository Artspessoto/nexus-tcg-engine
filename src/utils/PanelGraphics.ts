import Phaser from "phaser";
import { THEME_CONFIG } from "../constants/ThemeConfig";

export interface ToonPanelOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  radius?: number;
  borderColor?: number;
  borderWidth?: number;
  alpha?: number;
  showRivets?: boolean;
  showShadow?: boolean;
}

export function drawToonPanel(
  graphics: Phaser.GameObjects.Graphics,
  options: ToonPanelOptions,
): void {
  const { COLORS } = THEME_CONFIG;
  const {
    x,
    y,
    width,
    height,
    radius = 16,
    borderColor = COLORS.GOLD_METAL,
    borderWidth = 2.5,
    alpha = 0.92,
    showShadow = true,
  } = options;

  //drop shadow
  if (showShadow) {
    graphics.fillStyle(0x000000, 0.55);
    graphics.fillRoundedRect(x, y + 6, width, height, radius);
  }

  // Clean warm dark stone fill (avoids Phaser fillGradientStyle diagonal artifact)
  graphics.fillStyle(COLORS.PANEL_BG, alpha);
  graphics.fillRoundedRect(x, y, width, height, radius);

  //dark inner border for depth
  graphics.lineStyle(2, 0x000000, 0.65);
  graphics.strokeRoundedRect(
    x + 3,
    y + 3,
    width - 6,
    height - 6,
    Math.max(4, radius - 2),
  );

  //metallic outer border
  graphics.lineStyle(borderWidth, borderColor, 0.92);
  graphics.strokeRoundedRect(x, y, width, height, radius);
}

export function adjustHexColor(color: number, factor: number): number {
  const c = Phaser.Display.Color.IntegerToColor(color);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(c.red * factor);
  const g = clamp(c.green * factor);
  const b = clamp(c.blue * factor);
  return Phaser.Display.Color.GetColor(r, g, b);
}
