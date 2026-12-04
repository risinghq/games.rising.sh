import type * as THREE from "three";
import type { Bird } from "../data.js";
import type { RNG } from "../util.js";
import type { Season, Species, Tree } from "../types.js";

/** A colour, a pair of colours, or a bird's plumage. */
export type Variant = string | readonly string[] | Bird;

/** What the game draws on one twin besides its tree: a nest, a kite, a door. */
export interface Decor {
  type: string;
  pos: THREE.Vector3;
  scale: number;
  /** Horizontal direction the object faces. */
  out?: THREE.Vector3;
  up?: THREE.Vector3;
  tangent?: THREE.Vector3;
  len?: number;
  r?: number;
  variant?: Variant;
  bark?: string;
  barkTex?: string;
  seed?: number;
  /** 0 in daylight, 1 in the dark: how much the object glows. */
  night?: number;
  /** Growth time at which the object appears. */
  popT?: number;
  sway?: boolean;
}

export type Side = "A" | "B";

/** Where a difference landed and how to describe it; `text` names the side it is on. */
export interface Placement {
  anchor: THREE.Vector3;
  radius: number;
  text: (side: string, other?: string) => string;
  variant?: Variant;
}

/** A difference placed in a level. */
export interface Diff extends Placement {
  kind: string;
  side: Side;
  found: boolean;
  /** Seen from the front of the tree, not from its side. */
  front: boolean;
  /** Overrides the kind's name in the field guide. */
  name?: string;
  /** The note letter shown on the mark; given when the difference is noticed. */
  letter: string;
}

/** The tree as it was before any difference changed it. */
export interface TreeBefore {
  leafy: boolean;
  bloom: Tree["bloom"];
  fruits: Tree["fruits"];
  H: number;
}

/** A circle on screen that later differences must keep clear of. */
export interface UsedSpot {
  p: THREE.Vector3;
  r: number;
  front: boolean;
}

/** The state shared while one level's differences are placed. */
export interface DiffCtx {
  A: Tree;
  B: Tree;
  T0: TreeBefore;
  spec: Species;
  season: Season;
  mood: string;
  rng: RNG;
  H: number;
  crownR: number;
  cx: number;
  cz: number;
  used: UsedSpot[];
  touched: Set<number>;
  decoA: Decor[];
  decoB: Decor[];
  front: boolean;
  easy: boolean;
  /** Scale of added objects, from the tree's height and the level's difficulty. */
  S: number;
  /** Height of the lowest bough: the trunk below it is in plain view. */
  visTrunk: number;
}

/** A kind of difference: where it may appear and how it changes one twin. */
export interface DiffKind {
  /** Difficulty. */
  d: number;
  ok: (ctx: DiffCtx) => boolean;
  w?: (ctx: DiffCtx) => number;
  apply: (ctx: DiffCtx, side: Side) => Placement | null;
}

export interface LevelNames {
  latin: string;
  cultivar: string;
  common: string;
  locality: string;
  label: string;
}

export interface Level {
  no: number;
  sp: string;
  season: Season;
  mood: string;
  seed: number;
  A: Tree;
  B: Tree;
  decoA: Decor[];
  decoB: Decor[];
  diffs: Diff[];
  names: LevelNames;
  planned: number;
}
