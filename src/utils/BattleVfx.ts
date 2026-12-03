import Phaser from "phaser";
import { THEME_CONFIG } from "../constants/ThemeConfig";
import type { DefaultMode } from "../types/GameTypes";

export type DestroyCause = "COMBAT" | "EFFECT";

export function playPositionEffect(
  scene: Phaser.Scene,
  x: number,
  y: number,
  mode: DefaultMode,
): void {
  if (!scene.tweens?.chain) return;

  const isAtk = mode === "ATK";
  const iconKey = isAtk ? "crossed-swords" : "round-shield";
  const { DURATIONS, EASING } = THEME_CONFIG.ANIMATIONS;
  const depth = THEME_CONFIG.DEPTHS.OVERLAY_ACTIVATION;

  const startY = isAtk ? y : y - 38;

  const icon = scene.add
    .image(x, startY, iconKey)
    .setDisplaySize(48, 48)
    .setDepth(depth);

  const baseScale = icon.scaleX;

  if (isAtk) {
    //swords: start visible, tilted at -45 deg and small, then whip upright with a pop
    icon.setScale(baseScale * 0.4).setAngle(-45).setAlpha(0.9);
  } else {
    //shield: start visible, squashed above the card, then plant down firmly and snap open
    icon.setScale(baseScale * 1.35, baseScale * 0.25).setAlpha(0.9);
  }

  scene.tweens.chain({
    targets: icon,
    tweens: [
      isAtk
        ? {
            scaleX: baseScale * 1.25,
            scaleY: baseScale * 1.25,
            angle: 0,
            alpha: 1,
            y: y - 24,
            duration: DURATIONS.MEDIUM_FAST,
            ease: EASING.SPRING,
          }
        : {
            scaleX: baseScale * 1.15,
            scaleY: baseScale * 1.15,
            alpha: 1,
            y: y - 16,
            duration: DURATIONS.BASE,
            ease: EASING.BOUNCE,
          },
      {
        scaleX: baseScale * 1.2,
        scaleY: baseScale * 1.2,
        alpha: 0,
        y: isAtk ? y - 62 : y - 50,
        delay: DURATIONS.VERY_FAST,
        duration: DURATIONS.BASE,
        ease: EASING.COLLAPSE,
      },
    ],
    onComplete: () => icon.destroy(),
  });
}

export function playHitSparkEffect(
  scene: Phaser.Scene,
  x: number,
  y: number,
): void {
  if (!scene.add?.rectangle || !scene.tweens?.add) return;

  const { DURATIONS, EASING } = THEME_CONFIG.ANIMATIONS;
  const depth = THEME_CONFIG.DEPTHS.OVERLAY_ACTIVATION;
  const sparkCount = 8;

  for (let i = 0; i < sparkCount; i++) {
    const angleRad =
      (Math.PI * 2 * i) / sparkCount + (i % 2 === 0 ? 0.15 : -0.15);
    const dist = 46 + (i % 3) * 16;
    const color = i % 2 === 0 ? 0xfff3c4 : 0xffb703;

    const spark = scene.add
      .rectangle(x, y, 14, 4, color, 1)
      .setAngle(Phaser.Math.RadToDeg(angleRad))
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(depth);

    scene.tweens.add({
      targets: spark,
      x: {
        value: x + Math.cos(angleRad) * dist,
        duration: DURATIONS.BASE,
        ease: EASING.CUBIC,
      },
      y: {
        value: y + Math.sin(angleRad) * dist,
        duration: DURATIONS.BASE,
        ease: EASING.CUBIC,
      },
      scaleX: {
        value: 0.2,
        delay: DURATIONS.FASTEST,
        duration: DURATIONS.FAST,
        ease: EASING.COLLAPSE,
      },
      alpha: {
        value: 0,
        delay: DURATIONS.FASTEST,
        duration: DURATIONS.FAST,
        ease: EASING.COLLAPSE,
      },
      onComplete: () => spark.destroy(),
    });
  }
}

export function playCardDestroyEffect(
  scene: Phaser.Scene,
  x: number,
  y: number,
  cause: DestroyCause = "COMBAT",
): void {
  if (!scene.add?.rectangle || !scene.add?.circle || !scene.tweens?.add) return;

  const { DURATIONS, EASING } = THEME_CONFIG.ANIMATIONS;
  const depth = THEME_CONFIG.DEPTHS.OVERLAY_ACTIVATION;
  const isEffect = cause === "EFFECT";

  const flashColor = isEffect ? 0xc77dff : 0xfff3c4;
  const ringColor = isEffect ? 0xb565ff : 0xff8c2b;
  const shardColors = isEffect
    ? [0xc77dff, 0x9d4edd, 0x55d6ff, 0xffe082]
    : [0xffd966, 0xff6b2b, 0xe0c090, 0x6b5645];

  //impact flash (to hidden target card)
  const flash = scene.add
    .rectangle(x, y, 92, 126, flashColor, 0.65)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(depth);

  scene.tweens.add({
    targets: flash,
    scaleX: 1.18,
    scaleY: 1.18,
    alpha: 0,
    duration: DURATIONS.FAST,
    ease: EASING.SMOOTH,
    onComplete: () => flash.destroy(),
  });

  //expanding shockwave ring
  const ring = scene.add
    .circle(x, y, 26)
    .setStrokeStyle(4.5, ringColor, 1)
    .setFillStyle(ringColor, 0.12)
    .setScale(0.45)
    .setDepth(depth + 1);

  scene.tweens.add({
    targets: ring,
    scale: {
      value: 3.6,
      duration: DURATIONS.MEDIUM_SLOW,
      ease: EASING.CUBIC,
    },
    alpha: {
      value: 0,
      delay: DURATIONS.FASTEST,
      duration: DURATIONS.BASE,
      ease: EASING.COLLAPSE,
    },
    onComplete: () => ring.destroy(),
  });

  //diagonal slash streak for combat destruction (whips across fast, holds briefly, then fades)
  if (!isEffect) {
    const slash = scene.add
      .rectangle(x, y, 160, 10, 0xfff6d6, 1)
      .setAngle(-38)
      .setScale(0.05, 1.2)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(depth + 2);

    scene.tweens.add({
      targets: slash,
      scaleX: {
        value: 1.25,
        duration: DURATIONS.VERY_FAST,
        ease: EASING.SNAPPY,
      },
      scaleY: {
        value: 0.15,
        delay: DURATIONS.FASTEST,
        duration: DURATIONS.MEDIUM_FAST,
        ease: EASING.COLLAPSE,
      },
      alpha: {
        value: 0,
        delay: DURATIONS.VERY_FAST,
        duration: DURATIONS.FAST,
        ease: EASING.COLLAPSE,
      },
      onComplete: () => slash.destroy(),
    });
  }

  //shattering card shards (stay visible in flight, fade near the end)
  const shardCount = 14;
  for (let i = 0; i < shardCount; i++) {
    const angleRad =
      (Math.PI * 2 * i) / shardCount +
      Phaser.Math.Between(-15, 15) * (Math.PI / 180);
    const startOffsetX = Phaser.Math.Between(-24, 24);
    const startOffsetY = Phaser.Math.Between(-34, 34);
    const travel = Phaser.Math.Between(65, 125);
    const shardW = Phaser.Math.Between(9, 18);
    const shardH = Phaser.Math.Between(8, 16);
    const color = shardColors[i % shardColors.length];

    const shard = scene.add
      .rectangle(
        x + startOffsetX,
        y + startOffsetY,
        shardW,
        shardH,
        color,
        1,
      )
      .setAngle(Phaser.Math.Between(0, 360))
      .setDepth(depth + 2);

    const spin = i % 2 === 0 ? 180 : -180;
    const duration = Phaser.Math.Between(
      DURATIONS.SLOW,
      DURATIONS.SLOW + DURATIONS.FAST,
    );
    const fadeDelay = Math.round(duration * 0.45);
    const fadeDuration = duration - fadeDelay;

    scene.tweens.add({
      targets: shard,
      x: {
        value: x + startOffsetX + Math.cos(angleRad) * travel,
        duration,
        ease: EASING.CUBIC,
      },
      y: {
        value:
          y +
          startOffsetY +
          Math.sin(angleRad) * travel +
          (isEffect ? -28 : 22),
        duration,
        ease: EASING.CUBIC,
      },
      angle: {
        value: shard.angle + spin,
        duration,
        ease: EASING.SMOOTH,
      },
      scaleX: {
        value: 0.15,
        delay: fadeDelay,
        duration: fadeDuration,
        ease: EASING.COLLAPSE,
      },
      scaleY: {
        value: 0.15,
        delay: fadeDelay,
        duration: fadeDuration,
        ease: EASING.COLLAPSE,
      },
      alpha: {
        value: 0,
        delay: fadeDelay,
        duration: fadeDuration,
        ease: EASING.COLLAPSE,
      },
      onComplete: () => shard.destroy(),
    });
  }
}
