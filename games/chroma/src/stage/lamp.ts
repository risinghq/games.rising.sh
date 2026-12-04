import Phaser from "phaser";

// One warm lamp hangs above the counter, in front and to the left, so every
// cut-out casts its shadow down and to the right onto whatever stands behind it.
export const SHADOW = { color: 0x0b0d24, alpha: 0.45, dx: 9, dy: 7 } as const;
export const SHADOW_CSS = `rgba(11,13,36,${SHADOW.alpha})`;

// A flat dark copy of a moving cut-out, offset away from the lamp.
export function castShadow(
  scene: Phaser.Scene,
  source: Phaser.GameObjects.Image,
  depth: number,
): Phaser.GameObjects.Image {
  return scene.add
    .image(
      source.x + SHADOW.dx,
      source.y + SHADOW.dy,
      source.texture.key,
      source.frame.name,
    )
    .setOrigin(source.originX, source.originY)
    .setScale(source.scaleX, source.scaleY)
    .setFlip(source.flipX, source.flipY)
    .setTint(SHADOW.color)
    .setTintMode(Phaser.TintModes.FILL)
    .setAlpha(SHADOW.alpha)
    .setDepth(depth);
}
