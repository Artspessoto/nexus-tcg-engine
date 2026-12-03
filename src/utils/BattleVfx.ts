import { THEME_CONFIG } from "../constants/ThemeConfig";
import type { DefaultMode } from "../types/GameTypes";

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

  const icon = scene.add
    .image(x, y, iconKey)
    .setDisplaySize(48, 48)
    .setDepth(depth);

  const baseScale = icon.scaleX;

  if (isAtk) {
    // Espadas: começam inclinadas e pequenas para dar sensação de golpe ao girar até 0°
    icon.setScale(baseScale * 0.35).setAngle(-25).setAlpha(0);
  } else {
    // Escudo: começa achatado na vertical e expande como se estivesse travando no lugar
    icon.setScale(baseScale * 0.9, baseScale * 0.3).setAlpha(0);
  }

  scene.tweens.chain({
    targets: icon,
    tweens: [
      {
        scaleX: baseScale * 1.15,
        scaleY: baseScale * 1.15,
        angle: 0,
        alpha: 1,
        y: y - 24,
        duration: DURATIONS.FAST - 20,
        ease: EASING.SPRING,
      },
      {
        scaleX: baseScale * 1.25,
        scaleY: baseScale * 1.25,
        alpha: 0,
        y: y - 62,
        delay: 140,
        duration: DURATIONS.BASE + 60,
        ease: EASING.SMOOTH,
      },
    ],
    onComplete: () => icon.destroy(),
  });
}
