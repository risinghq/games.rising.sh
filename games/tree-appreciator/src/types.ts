import type * as THREE from "three";
import type { Range } from "./util.js";

export type Season =
  | "spring"
  | "summer"
  | "autumn"
  | "winter"
  | "dry"
  | "evergreen";

/** How a branch level rises and bends: shared by the trunk and every bough level. */
interface Growth {
  sections?: number;
  forkTip?: number;
  flare?: number;
  bottle?: number;
  tip?: number;
  taperExp?: number;
  gnarl?: number;
  tropism?: number;
  seek?: number;
  flat?: number;
  windBias?: number;
  radial: number;
}

export interface TrunkSpec extends Growth {
  len: Range;
  radius: Range;
  lean: Range;
}

export interface ForkSpec {
  chance: number;
  count: Range;
  angle: Range;
  len: number;
  radius: number;
}

/** One level of boughs growing off the level below it. */
export interface LevelSpec extends Growth {
  count?: Range;
  whorl?: { n: Range; per: Range };
  start: number;
  end?: number;
  angle: Range;
  len: number;
  radius: number;
  shape?: string;
  upBias?: number;
}

interface LeafBase {
  tex: string;
  size: Range;
  density: number;
  minLevel: number;
  aspect?: number;
  trunkTip?: number;
  upBias?: number;
  layer?: boolean;
}

/** Cards scattered along the twigs. */
export interface TwigLeaves extends LeafBase {
  mode: "twig" | "hang" | "flat" | "spray";
  start: number;
  tipStart: number;
  spread: number;
  minCount?: number;
}

/** Clouds of cards around the branch tips. */
export interface PadLeaves extends LeafBase {
  mode: "pad";
  padCount: Range;
  padSize: number;
  flatten: number;
  padUp?: number;
  padMinFrac?: number;
}

export type LeafSpec = TwigLeaves | PadLeaves;

export interface BlossomSpec {
  seasons: readonly Season[];
  tex: string;
  share: number;
  size: number;
}

export interface FruitSpec {
  seasons: readonly Season[];
  size: number;
  count: Range;
  colors: readonly (readonly string[])[];
}

export interface Species {
  genus: string;
  common: string;
  seasons: readonly Season[];
  trunk: TrunkSpec;
  fork: ForkSpec | null;
  levels: readonly LevelSpec[];
  leaves: LeafSpec;
  bark: { tex: string; color: string; twig: string };
  palette: Partial<Record<Season, readonly string[]>>;
  blossom?: BlossomSpec;
  evergreen?: boolean;
  fruit?: FruitSpec;
  canopyY?: Range;
}

/** Overrides a difference or a level asks of a tree's generator. */
export interface TreeOptions {
  heightScale?: number;
  girthScale?: number;
  leanExtra?: number;
  leanAz?: number;
  forceFork?: boolean;
  noFork?: boolean;
  boughCount?: number;
  spreadScale?: number;
  leafDensity?: number;
}

export interface Branch {
  id: number;
  level: number;
  parent: number;
  attachT: number;
  pts: THREE.Vector3[];
  rads: number[];
  length: number;
  children: number[];
  seed: number;
  forkDepth: number;
  t0: number;
  t1: number;
  leafy: boolean;
  /** Growth time of each spine point after a cut moved the tip. */
  ringT?: number[];
  gone?: boolean;
  snapped?: boolean;
  /** A cut-off branch grown again as a free-standing root. */
  isRoot?: boolean;
  /** Keeps the snow off this branch. */
  noSnow?: boolean;
}

export interface Leaf {
  p: THREE.Vector3;
  up: THREE.Vector3;
  spin: number;
  s: number;
  branch: number;
  /** Position along the branch, 0 at its base. */
  t: number;
  ci: number;
  cj: number;
  /** Texture variant: 1 is a blossom. */
  tex: number;
  flat: boolean;
  /** Time the leaf appears while the tree grows. */
  lt: number;
  ao: number;
  fluff: THREE.Vector3;
  gone?: boolean;
  noSnow?: boolean;
  /** Colours that replace the species palette for this leaf. */
  override?: readonly string[];
}

export interface Fruit {
  p: THREE.Vector3;
  s: number;
  ci: number;
  branch: number;
  /** Time the fruit appears while the tree grows. */
  t: number;
  gone?: boolean;
  color?: string;
}

/** A generated tree: branches, leaf cards and fruit, plus the measures taken once it is grown. */
export interface Tree {
  specKey: string;
  spec: Species;
  season: Season;
  seed: number;
  branches: Branch[];
  leaves: Leaf[];
  fruits: Fruit[];
  maxLevel: number;
  opts: TreeOptions;
  trunkLen: number;
  trunkRad: number;
  leanAz: number;
  windBias: THREE.Vector3;
  /** Expected branch length per level, used to scale child counts. */
  expLen: number[];
  leafy: boolean;
  canopyY: number;
  bloom: BlossomSpec | null;
  /** Blooms the tree although its season does not. */
  forceBloom?: BlossomSpec;
  fruitPalette?: readonly string[];
  bounds: { min: THREE.Vector3; max: THREE.Vector3 };
  /** Height of the tree's top. */
  H: number;
  cx: number;
  cz: number;
  halfW: number;
  crownC: THREE.Vector3;
  crownR: number;
  crownRv: number;
}
