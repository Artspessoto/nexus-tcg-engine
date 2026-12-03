import { describe, it, expect, vi } from "vitest";
import {
  playCardDestroyEffect,
  playHitSparkEffect,
  playPositionEffect,
} from "./BattleVfx";

describe("BattleVfx", () => {
  const createMockShape = () => ({
    angle: 0,
    setAngle: vi.fn().mockReturnThis(),
    setScale: vi.fn().mockReturnThis(),
    setBlendMode: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setStrokeStyle: vi.fn().mockReturnThis(),
    setFillStyle: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  });

  const createMockScene = (withTweens: boolean = true) => {
    const mockIcon = {
      scaleX: 0.1,
      setDisplaySize: vi.fn().mockReturnThis(),
      setDepth: vi.fn().mockReturnThis(),
      setScale: vi.fn().mockReturnThis(),
      setAngle: vi.fn().mockReturnThis(),
      setAlpha: vi.fn().mockReturnThis(),
      destroy: vi.fn(),
    };

    const shapes: ReturnType<typeof createMockShape>[] = [];
    const chainMock = vi.fn((config: { onComplete?: () => void }) => {
      config.onComplete?.();
    });
    const addTweenMock = vi.fn((config: { onComplete?: () => void }) => {
      config.onComplete?.();
    });

    const scene = {
      add: {
        image: vi.fn().mockReturnValue(mockIcon),
        rectangle: vi.fn(() => {
          const s = createMockShape();
          shapes.push(s);
          return s;
        }),
        circle: vi.fn(() => {
          const s = createMockShape();
          shapes.push(s);
          return s;
        }),
      },
      tweens: withTweens ? { chain: chainMock, add: addTweenMock } : {},
    } as unknown as Phaser.Scene;

    return { scene, mockIcon, shapes, chainMock, addTweenMock };
  };

  it("returns early when scene tweens are unavailable", () => {
    const { scene } = createMockScene(false);

    playPositionEffect(scene, 100, 200, "ATK");
    playHitSparkEffect(scene, 100, 200);
    playCardDestroyEffect(scene, 100, 200, "COMBAT");

    expect(scene.add.image).not.toHaveBeenCalled();
    expect(scene.add.rectangle).not.toHaveBeenCalled();
  });

  it("animates crossed-swords with slash angle for ATK mode and destroys icon on complete", () => {
    const { scene, mockIcon, chainMock } = createMockScene(true);

    playPositionEffect(scene, 500, 450, "ATK");

    expect(scene.add.image).toHaveBeenCalledWith(500, 450, "crossed-swords");
    expect(mockIcon.setAngle).toHaveBeenCalledWith(-45);
    expect(chainMock).toHaveBeenCalledTimes(1);
    expect(mockIcon.destroy).toHaveBeenCalledTimes(1);
  });

  it("animates round-shield with squash and plant motion for DEF mode and destroys icon on complete", () => {
    const { scene, mockIcon, chainMock } = createMockScene(true);

    playPositionEffect(scene, 500, 450, "DEF");

    expect(scene.add.image).toHaveBeenCalledWith(500, 412, "round-shield");
    expect(mockIcon.setAngle).not.toHaveBeenCalled();
    expect(mockIcon.setScale).toHaveBeenCalledWith(
      expect.closeTo(0.135, 5),
      expect.closeTo(0.025, 5),
    );
    expect(chainMock).toHaveBeenCalledTimes(1);
    expect(mockIcon.destroy).toHaveBeenCalledTimes(1);
  });

  it("playHitSparkEffect spawns sparks and destroys them on complete", () => {
    const { scene, shapes, addTweenMock } = createMockScene(true);

    playHitSparkEffect(scene, 508, 450);

    expect(scene.add.rectangle).toHaveBeenCalledTimes(8);
    expect(addTweenMock).toHaveBeenCalledTimes(8);
    shapes.forEach((s) => expect(s.destroy).toHaveBeenCalledTimes(1));
  });

  it("playCardDestroyEffect spawns flash, ring, slash, and shards for COMBAT", () => {
    const { scene, shapes } = createMockScene(true);

    playCardDestroyEffect(scene, 508, 450, "COMBAT");

    // 1 flash + 1 slash + 14 shards = 16 rectangles, 1 circle ring
    expect(scene.add.rectangle).toHaveBeenCalledTimes(16);
    expect(scene.add.circle).toHaveBeenCalledTimes(1);
    shapes.forEach((s) => expect(s.destroy).toHaveBeenCalledTimes(1));
  });

  it("playCardDestroyEffect spawns arcane flash, ring, and shards without slash for EFFECT", () => {
    const { scene, shapes } = createMockScene(true);

    playCardDestroyEffect(scene, 646, 279, "EFFECT");

    // 1 flash + 14 shards = 15 rectangles (no diagonal slash), 1 circle ring
    expect(scene.add.rectangle).toHaveBeenCalledTimes(15);
    expect(scene.add.circle).toHaveBeenCalledTimes(1);
    shapes.forEach((s) => expect(s.destroy).toHaveBeenCalledTimes(1));
  });
});
