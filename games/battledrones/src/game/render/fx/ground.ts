import type { Biome } from "../../../sim/types";
import { WATER_LEVEL } from "../../three/terrain";
import type { View } from "../../three/view";
import {
  biomeEmitters,
  LAVA_GOUT,
  SPLASH,
  SPRAY,
  tintedSparks,
  type BiomeEmitters,
} from "./emitters";

/** What a blast or a landing does to the ground at a point: dust and dirt, spray off water, a gout off lava. */
export class Ground {
  private readonly look: BiomeEmitters;

  constructor(
    private readonly v: View,
    biome: Biome,
  ) {
    this.look = biomeEmitters(biome);
  }

  /**
   * Is tile point (x, y) open water or lava? (Not a bridge deck, which sits
   * above the waterline, nor the very edge of a ford.)
   */
  liquid(x: number, y: number): boolean {
    const t = this.v.terrain;
    return (
      t.heightAt(x, y) < WATER_LEVEL - 0.03 && t.surfaceAt(x, y) <= WATER_LEVEL
    );
  }

  /** A puff of dust off the ground (mist off water). */
  dust(x: number, y: number, n = 1): void {
    const wet = !this.look.lava && this.liquid(x, y);
    this.v.particles.emit(
      wet ? SPRAY : this.look.dust,
      x,
      y,
      this.v.terrain.surfaceAt(x, y) + 0.05,
      n,
    );
  }

  /** Dirt thrown outward along the ground (a landing, a blast); spray or fire off water or lava. */
  kick(x: number, y: number, n: number): void {
    if (this.liquid(x, y)) this.splash(x, y, n);
    else
      this.v.particles.emit(
        this.look.kick,
        x,
        y,
        this.v.terrain.surfaceAt(x, y) + 0.08,
        n,
      );
  }

  /** Something hits the water (spray) or plunges into the lava (a gout of fire and sparks). */
  splash(x: number, y: number, n: number): void {
    const h = this.v.terrain.surfaceAt(x, y);
    if (this.look.lava) {
      this.v.particles.emit(LAVA_GOUT, x, y, h + 0.1, n);
      this.v.particles.emit(
        tintedSparks([0xffc257, 0xff7a1e]),
        x,
        y,
        h + 0.15,
        n,
      );
    } else this.v.particles.emit(SPLASH, x, y, h + 0.05, n);
  }

  /** Blast smoke for this ground. */
  get smoke() {
    return this.look.smoke;
  }

  get plumeTints() {
    return this.look.plumeTints;
  }
}
