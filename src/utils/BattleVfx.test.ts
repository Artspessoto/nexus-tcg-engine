import { describe, it, expect, vi } from "vitest";
import { playPositionEffect } from "./BattleVfx";

describe("BattleVfx", () => {
  const createMockScene = (withChain: boolean = true) => {
    const mockIcon = {
      scaleX: 0.1,
      setDisplaySize: vi.fn().mockReturnThis(),
      setDepth: vi.fn().mockReturnThis(),
      setScale: vi.fn().mockReturnThis(),
      setAngle: vi.fn().mockReturnThis(),
      setAlpha: vi.fn().mockReturnThis(),
      destroy: vi.fn(),
    };

    const chainMock = vi.fn((config: { onComplete?: () => void }) => {
      config.onComplete?.();
    });

    const scene = {
      add: {
        image: vi.fn().mockReturnValue(mockIcon),
      },
      tweens: withChain ? { chain: chainMock } : {},
    } as unknown as Phaser.Scene;

    return { scene, mockIcon, chainMock };
  };

  it("returns early when scene.tweens.chain is unavailable", () => {
    const { scene } = createMockScene(false);

    playPositionEffect(scene, 100, 200, "ATK");

    expect(scene.add.image).not.toHaveBeenCalled();
  });

  it("animates crossed-swords with slash angle for ATK mode and destroys icon on complete", () => {
    const { scene, mockIcon, chainMock } = createMockScene(true);

    playPositionEffect(scene, 500, 450, "ATK");

    expect(scene.add.image).toHaveBeenCalledWith(500, 450, "crossed-swords");
    expect(mockIcon.setAngle).toHaveBeenCalledWith(-25);
    expect(chainMock).toHaveBeenCalledTimes(1);
    expect(mockIcon.destroy).toHaveBeenCalledTimes(1);
  });

  it("animates round-shield with vertical squash for DEF mode and destroys icon on complete", () => {
    const { scene, mockIcon, chainMock } = createMockScene(true);

    playPositionEffect(scene, 500, 450, "DEF");

    expect(scene.add.image).toHaveBeenCalledWith(500, 450, "round-shield");
    expect(mockIcon.setAngle).not.toHaveBeenCalled();
    expect(mockIcon.setScale).toHaveBeenCalledWith(
      expect.closeTo(0.09, 5),
      expect.closeTo(0.03, 5),
    );
    expect(chainMock).toHaveBeenCalledTimes(1);
    expect(mockIcon.destroy).toHaveBeenCalledTimes(1);
  });
});
