import type Phaser from "phaser";
import { LAYOUT_CONFIG } from "@/constants/LayoutConfig";

export function getRenderScale(scene: Phaser.Scene): number {
  const scale = scene.registry?.get("renderScale");
  return typeof scale === "number" && scale > 0 ? scale : 1;
}

//maps the 1280x720 logical game world cleanly onto a HiDPI-scaled Phaser canvas
//(e.g. 2560x1440 on 2x Retina displays) without altering any world coordinates.
//
export function applyHiDPICamera(scene: Phaser.Scene): number {
  const renderScale = getRenderScale(scene);
  if (renderScale !== 1 && scene.cameras?.main) {
    scene.cameras.main.setZoom(renderScale);
    scene.cameras.main.centerOn(
      LAYOUT_CONFIG.SCREEN.CENTER_X,
      LAYOUT_CONFIG.SCREEN.CENTER_Y,
    );
  }
  return renderScale;
}
