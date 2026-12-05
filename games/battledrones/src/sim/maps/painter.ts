// fallow-ignore-file unused-class-member
import { hypot } from "../fmath";
import { turnTile } from "../sides";
import { Terrain, type World } from "../types";
import { inBounds, setTerrain, terrainAt } from "../world";
import type { Pt } from "./def";
import { seededHash, valueNoise } from "./noise";

/** Paints terrain shapes, always mirrored through the map centre (on a four-player map, copied a quarter turn at a time). */
export class Painter {
  /** `quarters`: a four-player map, every tile goes down four times, turned. */
  constructor(
    public w: World,
    public seed: number,
    private readonly quarters = false,
  ) {}

  private n(x: number, y: number, scale = 0.35): number {
    return valueNoise(x * scale, y * scale, this.seed) - 0.5;
  }

  /** Paint one tile and its mirror. `only` restricts which terrain may be overwritten. */
  set(tx: number, ty: number, t: Terrain, only?: Terrain[]): void {
    const { w } = this;
    if (this.quarters) {
      for (let q = 0; q < 4; q++) {
        const [x, y] = turnTile(q, w.width, w.height, tx, ty);
        if (!inBounds(w, x, y)) continue;
        if (only && !only.includes(terrainAt(w, x, y))) continue;
        setTerrain(w, x, y, t);
      }
      return;
    }
    for (const [x, y] of [
      [tx, ty],
      [w.width - 1 - tx, w.height - 1 - ty],
    ] as Pt[]) {
      if (!inBounds(w, x, y)) continue;
      if (only && !only.includes(terrainAt(w, x, y))) continue;
      setTerrain(w, x, y, t);
    }
  }

  /** Organic blob: a disc whose edge wobbles with noise. */
  blob(
    cx: number,
    cy: number,
    r: number,
    t: Terrain,
    wobble = 0.35,
    only?: Terrain[],
  ): void {
    const R = Math.ceil(r * (1 + wobble) + 1);
    for (let ty = Math.floor(cy - R); ty <= cy + R; ty++)
      for (let tx = Math.floor(cx - R); tx <= cx + R; tx++) {
        const d = hypot(tx + 0.5 - cx, ty + 0.5 - cy);
        if (d <= r * (1 + wobble * 2 * this.n(tx, ty)))
          this.set(tx, ty, t, only);
      }
  }

  /** Thick, gently wobbling polyline (rivers, ridges, roads). */
  stroke(
    pts: Pt[],
    width: number,
    t: Terrain,
    wobble = 0.25,
    only?: Terrain[],
  ): void {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i]!;
      const [x1, y1] = pts[i + 1]!;
      const len = hypot(x1 - x0, y1 - y0);
      const steps = Math.ceil(len * 3);
      for (let s = 0; s <= steps; s++) {
        const x = x0 + ((x1 - x0) * s) / steps;
        const y = y0 + ((y1 - y0) * s) / steps;
        const r = (width / 2) * (1 + wobble * 2 * this.n(x * 1.7, y * 1.7));
        const R = Math.ceil(r + 1);
        for (let ty = Math.floor(y - R); ty <= y + R; ty++)
          for (let tx = Math.floor(x - R); tx <= x + R; tx++)
            if (hypot(tx + 0.5 - x, ty + 0.5 - y) <= r)
              this.set(tx, ty, t, only);
      }
    }
  }

  /** Axis-aligned rectangle (inclusive). */
  rect(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    t: Terrain,
    only?: Terrain[],
  ): void {
    for (let ty = y0; ty <= y1; ty++)
      for (let tx = x0; tx <= x1; tx++) this.set(tx, ty, t, only);
  }

  /** Scatter small blobs of `t` with the given density over a region. */
  scatter(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    count: number,
    r: number,
    t: Terrain,
    only?: Terrain[],
  ): void {
    for (let i = 0; i < count; i++) {
      const x = x0 + seededHash(i, 17, this.seed) * (x1 - x0);
      const y = y0 + seededHash(i, 91, this.seed) * (y1 - y0);
      this.blob(
        x,
        y,
        r * (0.6 + seededHash(i, 5, this.seed) * 0.8),
        t,
        0.4,
        only,
      );
    }
  }
}
