import type { Biome } from "../../sim/types";
import type { Fields } from "./fields";
import { PAL, type Palette, type RGB } from "./palette";

/**
 * What the terrain shaders read and write for one pixel: the position (raw and
 * domain-warped), the per-pixel hashes, the shore distance, the slanted-deck
 * frame, and the colour being built. One object is reused for every pixel of a
 * rect; the colour is a typed array because doubles in closure slots are boxed
 * on every write.
 */
export class Surface {
  readonly color = new Float64Array(3);
  /** The weighted sum of the colours of every terrain blended at the pixel. */
  readonly blended = new Float64Array(3);
  readonly palette: Palette;
  readonly lava: boolean;
  readonly beach: boolean;
  readonly arctic: boolean;
  /** Bridges are riveted steel plates on lava maps, planks elsewhere. */
  readonly steelDecks: boolean;

  /** Tile-space position of the pixel, and the same after the domain warp. */
  u = 0;
  v = 0;
  warpedU = 0;
  warpedV = 0;
  /** Two per-pixel hashes in 0..1: grain and speckles. */
  grain = 0;
  speckle = 0;
  /** Signed distance to the nearest shore (+ into liquid). */
  shore = 0;
  /** On a slanted bridge's straight deck: along and across from its centre, and its half width. */
  onDeck = false;
  deckAlong = 0;
  deckAcross = 0;
  deckHalfWidth = 0;

  constructor(
    readonly grid: Uint8Array,
    readonly size: number,
    readonly fields: Fields,
    biome: Biome,
  ) {
    this.palette = PAL[biome] ?? PAL.temperate;
    this.lava = biome === "volcanic";
    this.beach = biome === "tropical";
    this.arctic = biome === "arctic";
    this.steelDecks = biome === "volcanic";
  }

  mix(a: RGB, b: RGB, k: number): void {
    const c = this.color;
    c[0] = a[0] + (b[0] - a[0]) * k;
    c[1] = a[1] + (b[1] - a[1]) * k;
    c[2] = a[2] + (b[2] - a[2]) * k;
  }

  toward(target: RGB, k: number): void {
    const c = this.color;
    c[0] = c[0]! + (target[0] - c[0]!) * k;
    c[1] = c[1]! + (target[1] - c[1]!) * k;
    c[2] = c[2]! + (target[2] - c[2]!) * k;
  }

  mul(k: number): void {
    const c = this.color;
    c[0] = c[0]! * k;
    c[1] = c[1]! * k;
    c[2] = c[2]! * k;
  }
}
