import * as THREE from "three";
import { clamp } from "../util.js";

/* Procedural canvas textures. Leaf and bark textures are drawn in greys so a
   per-instance colour can tint them; blossoms are drawn in colour. */

export type Ctx = CanvasRenderingContext2D;

interface Surface {
  canvas: HTMLCanvasElement;
  g: Ctx;
}

const cache: Record<string, THREE.Texture> = {};

/** Build a texture once per key. */
export function cached(key: string, build: () => THREE.Texture): THREE.Texture {
  return (cache[key] ??= build());
}

export function gray(l: number, a = 1): string {
  const v = Math.round(clamp(l, 0, 1) * 255);
  return a === 1 ? `rgb(${v},${v},${v})` : `rgba(${v},${v},${v},${a})`;
}

export function makeCanvas(w: number, h: number): Surface {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return { canvas, g: canvas.getContext("2d")! };
}

interface TexOptions {
  linear?: boolean;
  repeat?: boolean;
}

export function toTex(
  canvas: HTMLCanvasElement,
  opts: TexOptions = {},
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = opts.linear
    ? THREE.LinearSRGBColorSpace
    : THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (opts.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

/** Fill a canvas with one grey per pixel from `shade(x, y)`. */
export function paintGrayField(
  g: Ctx,
  w: number,
  h: number,
  shade: (x: number, y: number) => number,
): void {
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = clamp(shade(x, y), 0, 1) * 255,
        i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
}
