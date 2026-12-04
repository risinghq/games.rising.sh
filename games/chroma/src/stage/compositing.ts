import type Phaser from "phaser";
import { WIDTH } from "../run";
import { SHADOW, SHADOW_CSS } from "./lamp";

// Every layer is composited once into a canvas texture: grade, shading and
// shadow included. Play then draws a handful of large images instead of
// stacking overlays, which keeps fill rate low on weak school GPUs.

// A colour grade: keep `sat` of the saturation, then multiply by the light that
// reaches the layer. Far layers are greyer, darker and bluer, so the paint
// colours of the ducks stay the brightest thing on screen.
export interface Grade {
  sat: number;
  light: [number, number, number];
}

export function newCanvas(
  w: number,
  h: number,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext("2d", { willReadFrequently: true })!];
}

export function grade(ctx: CanvasRenderingContext2D, g: Grade): void {
  const { width, height } = ctx.canvas;
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const [lr, lg, lb] = g.light;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i]!;
    const gr = d[i + 1]!;
    const b = d[i + 2]!;
    const l = 0.3 * r + 0.59 * gr + 0.11 * b;
    d[i] = (l + (r - l) * g.sat) * lr;
    d[i + 1] = (l + (gr - l) * g.sat) * lg;
    d[i + 2] = (l + (b - l) * g.sat) * lb;
  }
  ctx.putImageData(img, 0, 0);
}

// An atlas frame, tiled to `w` by `h` when given, then graded. Tiling into a
// canvas avoids the seam a TileSprite over an atlas frame shows at each repeat.
export function framed(
  scene: Phaser.Scene,
  frameName: string,
  g: Grade,
  w?: number,
  h?: number,
) {
  const frame = scene.textures.getFrame("stall", frameName);
  const [canvas, ctx] = newCanvas(w ?? frame.cutWidth, h ?? frame.cutHeight);
  const image = frame.source.image as CanvasImageSource;
  for (let y = 0; y < canvas.height; y += frame.cutHeight) {
    for (let x = 0; x < canvas.width; x += frame.cutWidth) {
      ctx.drawImage(
        image,
        frame.cutX,
        frame.cutY,
        frame.cutWidth,
        frame.cutHeight,
        x,
        y,
        frame.cutWidth,
        frame.cutHeight,
      );
    }
  }
  grade(ctx, g);
  return canvas;
}

// Darkens the drawn pixels from `top` to `bottom` alpha: the lamp is above, so
// each layer is brighter at its top edge.
export function topLit(
  ctx: CanvasRenderingContext2D,
  top: number,
  bottom: number,
): void {
  const { width, height } = ctx.canvas;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, `rgba(8,8,24,${top})`);
  gradient.addColorStop(1, `rgba(8,8,24,${bottom})`);
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

// Darkens the drawn pixels towards the screen's side edges, where the lamp
// reaches least. `left` is the screen x of the canvas's left edge.
export function sideFalloff(ctx: CanvasRenderingContext2D, left: number): void {
  const { width, height } = ctx.canvas;
  const gradient = ctx.createLinearGradient(-left, 0, WIDTH - left, 0);
  gradient.addColorStop(0, "rgba(8,8,24,0.55)");
  gradient.addColorStop(0.25, "rgba(8,8,24,0)");
  gradient.addColorStop(0.75, "rgba(8,8,24,0)");
  gradient.addColorStop(1, "rgba(8,8,24,0.55)");
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

// Draws a cut-out with its flat shadow, offset away from the lamp by `reach`.
export function withShadow(
  ctx: CanvasRenderingContext2D,
  reach: number,
  draw: () => void,
): void {
  ctx.save();
  ctx.shadowColor = SHADOW_CSS;
  ctx.shadowOffsetX = SHADOW.dx * reach;
  ctx.shadowOffsetY = SHADOW.dy * reach;
  draw();
  ctx.restore();
}

export function texture(
  scene: Phaser.Scene,
  key: string,
  build: () => HTMLCanvasElement,
): string {
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, build());
  return key;
}
// A cut-out frame with room for its shadow baked in.
export function cutOut(
  scene: Phaser.Scene,
  frameName: string,
  g: Grade,
  reach: number,
  w?: number,
) {
  const art = framed(scene, frameName, g, w);
  const [canvas, ctx] = newCanvas(
    art.width + SHADOW.dx * reach,
    art.height + SHADOW.dy * reach,
  );
  withShadow(ctx, reach, () => ctx.drawImage(art, 0, 0));
  return { canvas, ctx };
}
