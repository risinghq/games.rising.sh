import { Terrain, type World } from "../../../sim/types";
import { FLAT, RES, TILE_H, TILE_NOISE, WATER_LEVEL } from "./look";
import { hash } from "./props";
import type { DeckSpan } from "./bridges";

function valueNoise(x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const s = (t: number) => t * t * (3 - 2 * t);
  const h = (i: number, j: number) => hash(i * 157 + j * 311, 7);
  const a = h(x0, y0);
  const b = h(x0 + 1, y0);
  const c = h(x0, y0 + 1);
  const d = h(x0 + 1, y0 + 1);
  return (
    a + (b - a) * s(fx) + (c - a) * s(fy) + (a - b - c + d) * s(fx) * s(fy)
  );
}

function fbm(x: number, y: number): number {
  return (
    valueNoise(x * 1.3, y * 1.3) * 0.55 +
    valueNoise(x * 2.9, y * 2.9) * 0.3 +
    valueNoise(x * 6.1, y * 6.1) * 0.15
  );
}

/** Reflect a coordinate back into [0, L] across the map's edge. */
export const reflect = (v: number, L: number) =>
  Math.min(L, Math.max(0, v < 0 ? -v : v > L ? 2 * L - v : v));

/** The map as a continuous surface: a height lattice sampled from the tile grid, and the skirt past its edge. */
export class Heightfield {
  readonly width: number;
  readonly height: number;
  /** Height lattice, (width*RES+1) × (height*RES+1). */
  private lattice: Float32Array;
  private latticeWidth: number;
  /** The bridges' main decks (they reach a little past their tiles onto the banks); set once the bridges are built. */
  spans: DeckSpan[] = [];

  constructor(private world: World) {
    this.width = world.width;
    this.height = world.height;
    this.latticeWidth = this.width * RES + 1;
    this.lattice = new Float32Array(
      this.latticeWidth * (this.height * RES + 1),
    );
    this.fillLattice();
  }

  /** The terrain type at a tile, clamped to the map. */
  tile(tx: number, ty: number): number {
    const x = Math.min(this.width - 1, Math.max(0, tx));
    const y = Math.min(this.height - 1, Math.max(0, ty));
    return this.world.terrain[y * this.width + x]!;
  }

  /** The analytic height: tile heights blended over ~a tile, plus terrain-weighted noise. */
  private analyticHeight(x: number, z: number): number {
    const R = 0.95;
    let sum = 0;
    let wsum = 0;
    let noise = 0;
    const tx0 = Math.floor(x - R - 0.5);
    const ty0 = Math.floor(z - R - 0.5);
    for (let ty = ty0; ty <= Math.floor(z + R); ty++)
      for (let tx = tx0; tx <= Math.floor(x + R); tx++) {
        const d = Math.hypot(tx + 0.5 - x, ty + 0.5 - z);
        if (d >= R) continue;
        const w = (1 - d / R) * (1 - d / R);
        const t = this.tile(tx, ty);
        sum += (TILE_H[t] ?? 0) * w;
        noise += (TILE_NOISE[t] ?? 0.02) * w;
        wsum += w;
      }
    if (wsum <= 0) return 0;
    const base = sum / wsum;
    const amp = noise / wsum;
    return base + (fbm(x, z) - 0.45) * amp * 2;
  }

  private fillLattice(): void {
    const rows = this.height * RES + 1;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < this.latticeWidth; i++)
        this.lattice[j * this.latticeWidth + i] = this.analyticHeight(
          i / RES,
          j / RES,
        );
  }

  /** Terrain surface height at tile point (x, y) (bilinear on the lattice). */
  heightAt(x: number, y: number): number {
    const fx = Math.min(this.width, Math.max(0, x)) * RES;
    const fy = Math.min(this.height, Math.max(0, y)) * RES;
    const i = Math.min(this.latticeWidth - 2, Math.floor(fx));
    const j = Math.min(this.height * RES - 1, Math.floor(fy));
    const u = fx - i;
    const v = fy - j;
    const L = this.lattice;
    const W = this.latticeWidth;
    const a = L[j * W + i]!;
    const b = L[j * W + i + 1]!;
    const c = L[(j + 1) * W + i]!;
    const d = L[(j + 1) * W + i + 1]!;
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  /**
   * The land's height anywhere, the skirt past the edge included: the map mirrored
   * for about a tile, its relief then easing flat by FLAT tiles out (so mirrored
   * outcrops and river channels don't carry on as copies of the map).
   */
  landAt(x: number, z: number): number {
    const h = this.heightAt(reflect(x, this.width), reflect(z, this.height));
    const ox = Math.max(0, -x, x - this.width);
    const oz = Math.max(0, -z, z - this.height);
    if (ox === 0 && oz === 0) return h;
    const t = Math.min(1, Math.max(0, (Math.hypot(ox, oz) - 1) / (FLAT - 1)));
    return h * (1 - t * t * (3 - 2 * t));
  }

  /** Whether (x, y) is on a bridge's main deck where it reaches onto the bank. */
  private onDeck(x: number, y: number): boolean {
    for (const s of this.spans) {
      const dx = x - s.cx;
      const dz = y - s.cz;
      if (
        Math.abs(dx * s.ux + dz * s.uz) <= s.hl &&
        Math.abs(dz * s.ux - dx * s.uz) <= s.hw
      )
        return true;
    }
    return false;
  }

  /** The deck height if (x, y) is on a bridge, else null. */
  private deckAt(x: number, y: number, h: number): number | null {
    if (this.tile(Math.floor(x), Math.floor(y)) === Terrain.Bridge)
      return DECK_HEIGHT;
    if (h < DECK_HEIGHT && this.spans.length && this.onDeck(x, y))
      return DECK_HEIGHT;
    return null;
  }

  /** Where a ground vehicle rides: the deck on bridges, else the terrain (fords sink a little). */
  groundAt(x: number, y: number, hover = false): number {
    const h = this.heightAt(x, y);
    const deck = this.deckAt(x, y, h);
    if (deck !== null) return deck;
    return hover ? Math.max(h, WATER_LEVEL) : h;
  }

  /** Height for things that sit ON the surface (decals, rings): water counts as a floor. */
  surfaceAt(x: number, y: number): number {
    const h = this.heightAt(x, y);
    return this.deckAt(x, y, h) ?? Math.max(h, WATER_LEVEL);
  }
}

const DECK_HEIGHT = 0.02;
