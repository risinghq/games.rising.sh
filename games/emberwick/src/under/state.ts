// ============================================================================
//  UNDERGROUND — the Gilded Goose's cellar, the smugglers' tunnels and den,
//  Orrin's undercroft and the troll's cave under the mountain.
//
//  Layout is a set of walkable "regions" (flat polygons or ramps). Walls rise
//  wherever a region's edge doesn't open onto another region at roughly the
//  same floor height, so rooms, passages and junctions join up on their own.
//  Everything here uses the underground material: no ceilings, camera-side
//  walls cut down low, and the whole layer is sliced a few metres above the
//  player so the camera can always look straight in.
// ============================================================================
import * as THREE from "three";
import type { CoreVec3 } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { Batch } from "../core/geometry/batches.js";
import type { CoreBoxCollider } from "../core/physics.js";
import type { RegionPoint } from "../vegetation/vegetation-types.js";
import type { RegionSite3 } from "../regions/region-types-paths.js";

interface RegionUnderZone {
  id: string;
  name: string;
  sub: string;
  stairTop?: RegionPoint;
}
export interface RegionUnderStyle {
  wall: number;
  pat: number;
  out: number;
  top: number;
  floor: number;
  floorPat: number;
  T: number;
}
interface RegionUnderRamp {
  a: RegionPoint;
  b: RegionPoint;
  ya: number;
  yb: number;
  dx?: number;
  dz?: number;
  L2?: number;
}
interface RegionUnderSeg {
  a: RegionPoint;
  b: RegionPoint;
  w: number;
  ya: number;
  yb: number;
}
export interface RegionUnderRegion {
  pts: RegionPoint[];
  y: number;
  wall: boolean;
  floor: boolean;
  walk: boolean;
  h: number;
  ceil: number;
  style: RegionUnderStyle;
  zone: string | null;
  open: number[];
  lift: number;
  ramp?: RegionUnderRamp | null;
  seg?: RegionUnderSeg;
  stairs?: boolean | number[];
  portal?: boolean;
  T?: number;
  batch?: string;
  floorC?: number;
  floorPat?: number;
  stepC?: number;
  maxY?: number;
  onWall?: (
    r: RegionUnderRegion,
    a: RegionPoint,
    b: RegionPoint,
    nix: number,
    niz: number,
    ya: number,
    yb: number,
  ) => void;
  minx: number;
  maxx: number;
  minz: number;
  maxz: number;
}
export interface RegionUnderOptions extends Partial<
  Omit<RegionUnderRegion, "pts" | "y">
> {
  pts: RegionPoint[];
  y: number;
  openAt?: RegionPoint[];
}
export type RegionUnderShape = Partial<Omit<RegionUnderOptions, "pts" | "y">>;
export const UGR: RegionUnderRegion[] = []; // regions
export const UGM: THREE.Mesh[] = []; // meshes of the underground layer
export const UGB: Record<string, Batch> = {}; // zone id -> Batch
interface RegionUgCrypt {
  y0: number;
  yL: number;
  dx: number;
  dz: number;
}
interface RegionUgCryptWall extends RegionSite3 {
  mesh: THREE.Mesh;
  col: CoreBoxCollider;
}
interface RegionUgPlaces {
  CY: number;
  VY: number;
  DY: number;
  F: number;
  walls: [RegionPoint, RegionPoint][];
  collapse: RegionPoint;
  mouthIn: RegionPoint;
  pool: RegionSite3;
  crypt: RegionUgCrypt;
  cryptC: RegionSite3;
  adaTomb: RegionSite3;
  cryptWall: RegionUgCryptWall;
  depthIssues: number;
  dunstan: THREE.Vector3;
  cellarRats: [CoreVec3, CoreVec3, CoreVec3, CoreVec3];
  hatInvisible: THREE.Vector3;
  imp: THREE.Vector3;
  nettleSack: RegionSite3;
  ratRuns: [CoreVec3, CoreVec3][];
  sheepPen: [number, number, number, number];
  troll: RegionSite3;
  bats: [number, number, number, number][];
  curtain: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
}
export const UGP = {} as RegionUgPlaces; // notable places (troll, imp, rats' runs...)
export const UGZ: Record<string, RegionUnderZone> &
  Record<
    "cellar" | "tunnels" | "den" | "vault" | "cave" | "crypt",
    RegionUnderZone
  > = {
  cellar: { id: "cellar", name: "The Gilded Goose", sub: "Cellar" },
  tunnels: {
    id: "tunnels",
    name: "Smugglers' Tunnels",
    sub: "Beneath Emberwick",
  },
  den: { id: "den", name: "Smugglers' Den", sub: "Beneath Emberwick" },
  vault: { id: "vault", name: "Orrin's Undercroft", sub: "Beneath the tower" },
  cave: { id: "cave", name: "Grumblethorn's Cave", sub: "Under the mountain" },
  crypt: {
    id: "crypt",
    name: "The Founders' Barrow",
    sub: "Beneath the Downs",
  },
};
export const UGS: Record<string, RegionUnderStyle> = {
  masonry: {
    wall: 0xa3977f,
    pat: PAT.STONE,
    out: 0x5a5248,
    top: 0x4a4136,
    floor: 0x958a7a,
    floorPat: PAT.COBBLE,
    T: 0.5,
  },
  earth: {
    wall: 0x9a8468,
    pat: PAT.COBBLE,
    out: 0x4e4032,
    top: 0x4c3e30,
    floor: 0x8e7656,
    floorPat: PAT.GROUND,
    T: 0.5,
  },
  arcane: {
    wall: 0x8a8ca0,
    pat: PAT.STONE,
    out: 0x45465a,
    top: 0x3c3c4a,
    floor: 0x77798a,
    floorPat: PAT.STONE,
    T: 0.5,
  },
  rock: {
    wall: 0x8e867c,
    pat: PAT.ROCK,
    out: 0x4e4842,
    top: 0x47413a,
    floor: 0x7a7266,
    floorPat: PAT.GROUND,
    T: 0.65,
  },
  crypt: {
    wall: 0x9a988a,
    pat: PAT.STONE,
    out: 0x4a4840,
    top: 0x3a3832,
    floor: 0x7e7c70,
    floorPat: PAT.COBBLE,
    T: 0.55,
  },
};
export let UGMAT: THREE.Material | null = null;
// layer state: which underground zone the party is in, the slice transition, what's shown
export const UG: {
  zone: string | null;
  k: number;
  dir: number;
  sweepT: number;
  candT: number;
  surfHidden: boolean;
  ugShown: boolean;
  peek: boolean;
  smY: number;
  hold?: boolean;
} = {
  zone: null,
  k: 0,
  dir: 0,
  sweepT: 1,
  candT: 0,
  surfHidden: false,
  ugShown: false,
  peek: false,
  smY: 0,
};
export const UGL = {
  sky: new THREE.Color(0xa8967e),
  gnd: new THREE.Color(0x3e3226),
  hi: 1.3,
  fog: new THREE.Color(0x0e0b09),
  ex: 1.42,
  near: 16,
  far: 48,
};
export function ugBatch(z: string) {
  return UGB[z] || (UGB[z] = new Batch(true));
}

export function setUGMAT(value: typeof UGMAT): void {
  UGMAT = value;
}
