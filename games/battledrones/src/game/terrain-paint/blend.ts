import { Terrain } from "../../sim/types";

const WATER = Terrain.Water;
const BRIDGE = Terrain.Bridge;

/**
 * The terrains that contribute to one pixel, each with a weight. A pixel
 * inside one terrain has one entry; near a border the 3×3 tiles round the
 * warped point are weighted by a quadratic B-spline (it rounds off the grid's
 * stair-steps) and sharpened so borders stay crisp (membership⁸, normalised).
 */
export class Blend {
  count = 0;
  readonly terrain = new Int32Array(9);
  /** Normalised weight of each entry. */
  readonly weight = new Float64Array(9);
  /** Raw B-spline membership of each entry. */
  readonly membership = new Float64Array(9);
  private readonly splineX = new Float64Array(3);
  private readonly splineY = new Float64Array(3);

  only(t: number): void {
    this.terrain[0] = t;
    this.membership[0] = this.weight[0] = 1;
    this.count = 1;
  }

  /** `ci`, `cj`: the tile under the warped point; `dx`, `dy`: the point's offset from its centre, clamped to ±0.5. */
  spline(
    grid: Uint8Array,
    size: number,
    ci: number,
    cj: number,
    dx: number,
    dy: number,
  ): void {
    const { splineX: bx, splineY: by } = this;
    bx[0] = 0.5 * (0.5 - dx) * (0.5 - dx);
    bx[1] = 0.75 - dx * dx;
    bx[2] = 0.5 * (0.5 + dx) * (0.5 + dx);
    by[0] = 0.5 * (0.5 - dy) * (0.5 - dy);
    by[1] = 0.75 - dy * dy;
    by[2] = 0.5 * (0.5 + dy) * (0.5 + dy);
    this.count = 0;
    for (let oy = 0; oy < 3; oy++) {
      const row = Math.min(size - 1, Math.max(0, cj + oy - 1)) * size;
      for (let ox = 0; ox < 3; ox++) {
        const t = grid[row + Math.min(size - 1, Math.max(0, ci + ox - 1))]!;
        // round a deck, the river runs on
        this.add(t === BRIDGE ? WATER : t, bx[ox]! * by[oy]!);
      }
    }
    this.sharpen();
  }

  private add(t: number, weight: number): void {
    for (let q = 0; q < this.count; q++)
      if (this.terrain[q] === t) {
        this.membership[q] = this.membership[q]! + weight;
        return;
      }
    this.terrain[this.count] = t;
    this.membership[this.count] = weight;
    this.count++;
  }

  private sharpen(): void {
    let total = 0;
    for (let q = 0; q < this.count; q++) {
      const m2 = this.membership[q]! * this.membership[q]!;
      const m4 = m2 * m2;
      this.weight[q] = m4 * m4;
      total += this.weight[q]!;
    }
    for (let q = 0; q < this.count; q++)
      this.weight[q] = this.weight[q]! / total;
  }
}
