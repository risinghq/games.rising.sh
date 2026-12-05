import type * as THREE from "three";
import type { rng } from "../kit.js";
import type { Kit } from "../types.js";
import type { Giant, GiantPlant } from "../../sim/state.js";
import type { State } from "../../sim/types.js";

export type Random = ReturnType<typeof rng>;

/** What one plot's fruit reads. The legend stand-in and an absent second plot fill only part of it. */
export type FruitState = Partial<
  Pick<
    GiantPlant,
    | "stage"
    | "setDay"
    | "wc"
    | "gain"
    | "est"
    | "split"
    | "creaking"
    | "softSpot"
    | "treated"
    | "color"
    | "shape"
    | "stripe"
    | "scarsBy"
    | "scars"
    | "mustache"
    | "twins"
    | "rotated"
  >
>;

/** What the corner reads of the giant: the fruit, the seedling's days, her care and the second plot. */
export type GiantVisualState = FruitState &
  Partial<
    Pick<
      Giant,
      | "name"
      | "seed"
      | "germDay"
      | "transplantDay"
      | "rootedDay"
      | "m"
      | "shade"
      | "feed"
      | "kelpFree"
      | "radio"
      | "hat"
    >
  > & {
    plot2?: GiantPlant | null;
  };

/** What every component builds against. */
export interface GiantContext {
  root: THREE.Group;
  kit: Kit;
  /** Terrain height at the corner's centre. */
  groundY: number;
  heightAt(x: number, z: number): number;
  random: Random;
}

/** One frame of the corner, computed once in index.ts and handed to every component's sync. */
export interface GiantFrame {
  plant: GiantVisualState;
  /** True when Grandpa's legendary BIG EARL stands in: the title, a new farm, or no state. */
  legend: boolean;
  stage: string;
  day: number;
  clock: State["clock"] | undefined;
  state: State | null;
  /** The primary plot holds fruit that survived the cull. */
  fruiting: boolean;
  deltaTime: number;
  elapsedTime: number;
}
