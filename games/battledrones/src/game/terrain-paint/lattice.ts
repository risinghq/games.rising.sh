import { sample, vn } from "./noise";
import type { Palette } from "./palette";

/** Domain-warp amplitude (tiles): how far edges wander from the grid lines. */
const WARP = 0.42;

/**
 * The low-frequency terms (domain warp, brightness drift, warm/cool drift) on
 * a coarse lattice every `step` px, aligned to the whole map so any rect reads
 * the same values, bilinear in between.
 */
export class Lattice {
  /** Offsets and gains at the last `read`: warp in tiles, brightness as a multiplier, warmth in colour levels. */
  warpU = 0;
  warpV = 0;
  brightness = 1;
  warmth = 0;

  private readonly step: number;
  private readonly firstX: number;
  private readonly firstY: number;
  private readonly width: number;
  /** Four values per node: warp u, warp v, brightness, warmth. */
  private readonly nodes: Float32Array;

  constructor(
    noise: Float32Array,
    warpStrength: Float32Array,
    size: number,
    palette: Palette,
    pxPerTile: number,
    x0: number,
    y0: number,
    w: number,
    h: number,
  ) {
    const step = Math.max(1, Math.round(pxPerTile / 6));
    this.step = step;
    this.firstX = Math.floor(x0 / step);
    this.firstY = Math.floor(y0 / step);
    this.width = Math.floor((x0 + w - 1) / step) - this.firstX + 2;
    const height = Math.floor((y0 + h - 1) / step) - this.firstY + 2;
    this.nodes = new Float32Array(this.width * height * 4);
    for (let j = 0; j < height; j++)
      for (let i = 0; i < this.width; i++) {
        const u = ((this.firstX + i) * step + 0.5) / pxPerTile;
        const v = ((this.firstY + j) * step + 0.5) / pxPerTile;
        const amp = WARP * sample(warpStrength, size, u, v);
        const o = (j * this.width + i) * 4;
        this.nodes[o] =
          amp *
          ((vn(noise, u * 0.55 + 17.3, v * 0.55 + 3.1) - 0.5) * 1.6 +
            (vn(noise, u * 1.9 + 41.7, v * 1.9 + 8.9) - 0.5) * 0.6);
        this.nodes[o + 1] =
          amp *
          ((vn(noise, u * 0.55 + 91.1, v * 0.55 + 57.7) - 0.5) * 1.6 +
            (vn(noise, u * 1.9 + 23.3, v * 1.9 + 77.1) - 0.5) * 0.6);
        this.nodes[o + 2] =
          1 +
          (vn(noise, u * 0.09 + 31.1, v * 0.09 + 11.3) - 0.5) * 2 * palette.low;
        this.nodes[o + 3] =
          (vn(noise, u * 0.07 + 71.7, v * 0.07 + 41.9) - 0.5) *
          palette.low *
          60;
      }
  }

  /** Interpolate the lattice at global pixel (X, Y) into `warpU`, `warpV`, `brightness` and `warmth`. */
  read(X: number, Y: number): void {
    const { step, nodes, width } = this;
    const col = Math.floor(X / step) - this.firstX;
    const row = Math.floor(Y / step) - this.firstY;
    const fx = (X - (this.firstX + col) * step) / step;
    const fy = (Y - (this.firstY + row) * step) / step;
    const topLeft = (row * width + col) * 4;
    const topRight = topLeft + 4;
    const bottomLeft = topLeft + width * 4;
    const bottomRight = bottomLeft + 4;
    const wTopLeft = (1 - fx) * (1 - fy);
    const wTopRight = fx * (1 - fy);
    const wBottomLeft = (1 - fx) * fy;
    const wBottomRight = fx * fy;
    const lerp = (k: number) =>
      nodes[topLeft + k]! * wTopLeft +
      nodes[topRight + k]! * wTopRight +
      nodes[bottomLeft + k]! * wBottomLeft +
      nodes[bottomRight + k]! * wBottomRight;
    this.warpU = lerp(0);
    this.warpV = lerp(1);
    this.brightness = lerp(2);
    this.warmth = lerp(3);
  }
}
