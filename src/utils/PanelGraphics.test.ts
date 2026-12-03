import { describe, it, expect, vi } from "vitest";
import { adjustHexColor, drawToonPanel } from "./PanelGraphics";

describe("PanelGraphics", () => {
  const createMockGraphics = () =>
    ({
      fillStyle: vi.fn().mockReturnThis(),
      fillRoundedRect: vi.fn().mockReturnThis(),
      lineStyle: vi.fn().mockReturnThis(),
      strokeRoundedRect: vi.fn().mockReturnThis(),
    }) as unknown as Phaser.GameObjects.Graphics;

  it("drawToonPanel draws shadow, body, inner border, and outer border by default", () => {
    const gfx = createMockGraphics();

    drawToonPanel(gfx, { x: 10, y: 20, width: 200, height: 100 });

    expect(gfx.fillRoundedRect).toHaveBeenCalledTimes(2);
    expect(gfx.strokeRoundedRect).toHaveBeenCalledTimes(2);
  });

  it("drawToonPanel skips drop shadow when showShadow is false", () => {
    const gfx = createMockGraphics();

    drawToonPanel(gfx, {
      x: 0,
      y: 0,
      width: 120,
      height: 60,
      radius: 4,
      borderColor: 0xffcc00,
      borderWidth: 2,
      alpha: 0.85,
      showShadow: false,
    });

    expect(gfx.fillRoundedRect).toHaveBeenCalledTimes(1);
    expect(gfx.strokeRoundedRect).toHaveBeenCalledTimes(2);
  });

  it("adjustHexColor darkens, lightens, and clamps RGB channels within 0..255", () => {
    expect(adjustHexColor(0x804020, 0.5)).toBe(0x402010);
    expect(adjustHexColor(0x808080, 1.5)).toBe(0xc0c0c0);
    expect(adjustHexColor(0xffffff, 2)).toBe(0xffffff);
    expect(adjustHexColor(0x102030, -1)).toBe(0x000000);
  });
});
