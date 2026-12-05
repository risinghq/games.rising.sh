// ============================================================================
//  Building system: walls with openings, timber framing, floors with stair
//  holes, stairs, partitions, roofs. Every piece lands in a FadeGroup so the
//  cutaway system can ghost walls, hide upper floors and lift the roof.
// ============================================================================
import * as THREE from "three";
import { DEG, V3 } from "../shared.js";
import { B } from "./builder.js";
import { CoreFadeGroupOpts, FadeGroup } from "../fade_groups.js";
import { CTX } from "./build_context.js";
import type { GeomColor, GeomVec2 } from "./types.js";

export type GeomWallSide = "S" | "N" | "E" | "W";
type GeomRail = [number, number, number, number];
export type GeomOpenType = "door" | "window" | "open";
interface GeomPlane {
  px: number;
  pz: number;
  nx: number;
  nz: number;
  tx: number;
  tz: number;
  hl: number;
}
export interface GeomOpening {
  type?: GeomOpenType;
  x: number;
  w: number;
  b: number;
  h: number;
  frame?: GeomColor;
  glass?: string;
  shutters?: GeomColor;
  flowers?: boolean;
  openAng?: number;
  color?: GeomColor;
  d?: number;
}
export interface GeomWallStyle {
  ext: GeomColor;
  extPat?: number;
  int: GeomColor;
  intPat?: number;
  timber?: GeomColor;
  plinth?: { h: number; c: GeomColor; pat?: number };
  wainscot?: GeomColor;
  trim?: GeomColor;
  sill?: GeomColor;
}
export interface GeomGableOptions {
  thick?: number;
  fascia?: GeomColor;
  ridge?: boolean;
  gables?: boolean;
  gableColor?: GeomColor;
  gablePat?: number;
  gableT?: number;
  timber?: GeomColor;
  gableWindow?: boolean;
}
export interface GeomBuildOptions {
  interior?: boolean;
  ground?: boolean;
  floorY?: number;
  noBraces?: boolean;
}
export interface GeomStair {
  from: number;
  x: number;
  z: number;
  ry: number;
  w: number;
  len: number;
  open?: "L" | "R" | "both" | "none";
  c?: GeomColor;
  hx?: number;
  hz?: number;
  hw?: number;
  hl?: number;
  holeW?: number;
  rails?: GeomRail[];
}
interface GeomPart {
  f: number;
  a: GeomVec2;
  b: GeomVec2;
  ops?: Array<Partial<GeomOpening> & { d: number }>;
  c?: GeomColor;
  pat?: number;
}
export interface GeomCellar {
  hole: [number, number, number, number];
  rails?: GeomRail[];
}
export interface GeomRoof {
  type: "gable" | "thatch" | "hip";
  axis?: "x" | "z";
  pitch: number;
  oh: number;
  c: GeomColor;
  pat: number;
  h?: number;
  gableColor?: GeomColor;
  gablePat?: number;
  timber?: GeomColor;
  gableWindow?: boolean;
  fascia?: GeomColor;
}
export interface GeomChimney {
  x: number;
  z: number;
  top: number;
  from?: number;
  w?: number;
  d?: number;
  c?: GeomColor;
  pat?: number;
}
interface GeomOctRoof {
  h: number;
  oh: number;
  c: GeomColor;
  pat: number;
}
interface GeomBuildingBase {
  id: string;
  name: string;
  sub?: string;
  levels: number[];
  wallTop: number;
  floorNames?: string[];
  x: number;
  z: number;
  y?: number;
  rot?: number;
  t?: number;
  openAir?: boolean;
  style: GeomWallStyle;
  styleUp?: GeomWallStyle;
  open?: Record<string | number, [number, GeomOpening][]>;
  skipWall?: string[];
  cellar?: GeomCellar;
  stairs?: GeomStair[];
  parts?: GeomPart[];
  chimneys?: GeomChimney[];
  found?: GeomColor;
  foundDepth?: number;
  floorC?: GeomColor;
  floorPat?: number;
  floorUpC?: GeomColor;
  quoin?: GeomColor;
  mapColor?: GeomColor;
  noPad?: boolean;
  padM?: number;
  padF?: number;
  onWall?: (
    b: Building,
    side: GeomWallSide | number,
    floor: number,
    grp: FadeGroup,
  ) => void;
  roofExtra?: (b: Building) => void;
  furnish?: (b: Building, floor: number) => void;
  exterior?: (b: Building) => void;
}
export type GeomRectSpec = GeomBuildingBase & {
  w: number;
  d: number;
  R?: undefined;
  roof: GeomRoof;
};
export type GeomOctSpec = GeomBuildingBase & {
  R: number;
  w?: undefined;
  d?: undefined;
  roof: GeomOctRoof;
};
type GeomBuildingSpec = GeomRectSpec | GeomOctSpec;
interface GeomDoor {
  mesh: THREE.Mesh;
  base: THREE.Matrix4;
  ang: number;
  target: number;
  x: number;
  y: number;
  z: number;
  open: number;
  grp: FadeGroup;
}

export const BUILDINGS: Building[] = [];
export const DOORS: GeomDoor[] = [];

export function withLocal(fn: () => void) {
  // build into a fresh identity frame (for animated meshes)
  const m = B.m.clone(),
    st = B.st.slice(),
    tg = B.tgt;
  B.m.identity();
  B.st.length = 0;
  try {
    fn();
  } finally {
    B.m.copy(m);
    B.st = st;
    B.tgt = tg;
  }
}
export function planeHere(hl: number = 99) {
  const p = B.wp(0, 0, 0),
    n = B.wdir(0, 0, 1),
    t = B.wdir(1, 0, 0);
  return { px: p.x, pz: p.z, nx: n.x, nz: n.z, tx: t.x, tz: t.z, hl };
}

export class Building {
  declare s: GeomBuildingSpec;
  declare id: string;
  declare name: string;
  declare sub: string;
  declare levels: number[];
  declare wallTop: number;
  declare floorNames: string[];
  declare M: THREE.Matrix4;
  declare groups: FadeGroup[];
  declare base: FadeGroup;
  declare roof: FadeGroup;
  declare furn: FadeGroup[];
  declare slabs: FadeGroup[];
  declare walls: Array<Partial<Record<GeomWallSide | number, FadeGroup>>>;
  declare zone: GeomVec2[] | null;
  declare zoneOut: GeomVec2[] | null;
  declare mapColor: GeomColor;
  declare footprint: GeomVec2[] | null;
  constructor(s: GeomBuildingSpec) {
    this.s = s;
    this.id = s.id;
    this.name = s.name;
    this.sub = s.sub || "";
    this.levels = s.levels;
    this.wallTop = s.wallTop;
    this.floorNames = s.floorNames || [
      "Ground floor",
      "Upper floor",
      "Top floor",
    ];
    this.M = new THREE.Matrix4()
      .makeRotationY((s.rot || 0) * DEG)
      .setPosition(s.x, s.y || 0, s.z);
    this.groups = [];
    this.base = this.group("base", { kind: "base", floor: -1 });
    this.roof = this.group("roof", { kind: "roof", floor: 99 });
    this.furn = [];
    this.slabs = [];
    this.walls = [];
    this.zone = null;
    this.zoneOut = null;
    this.mapColor = s.mapColor || 0x8a5a3a;
    this.footprint = null;
    BUILDINGS.push(this);
  }
  group(
    name: string,
    o: Omit<CoreFadeGroupOpts, "side"> & { side?: GeomWallSide | number },
  ) {
    const { side, ...rest } = o;
    const g = new FadeGroup({
      name: this.id + ":" + name,
      building: this,
      ...rest,
    });
    if (side !== undefined) Object.assign(g, { side });
    this.groups.push(g);
    return g;
  }
  furnGroup(f: number) {
    return (
      this.furn[f] ||
      (this.furn[f] = this.group("furn" + f, { kind: "furn", floor: f }))
    );
  }
  slabGroup(f: number) {
    return (
      this.slabs[f] ||
      (this.slabs[f] = this.group("slab" + f, { kind: "slab", floor: f }))
    );
  }
  local(x: number, z: number): GeomVec2 {
    const v = new V3(x, 0, z).applyMatrix4(this.M);
    return [v.x, v.z];
  }
  localY(x: number, y: number, z: number) {
    return new V3(x, y, z).applyMatrix4(this.M);
  }
  floorOf(y: number) {
    let f = 0;
    for (let i = 0; i < this.levels.length; i++)
      if (y >= this.levels[i] + (this.s.y || 0) - 0.6) f = i;
    return f;
  }
  frame() {
    B.reset(this.M);
    return this;
  }
  // run fn inside the floor's furniture group with emitter context
  furnish(f: number, fn: (b: Building, f: number) => void) {
    this.frame();
    const g = this.furnGroup(f);
    B.to(g.batch);
    B.occ = 0;
    CTX.b = this;
    CTX.f = f;
    CTX.grp = g;
    B.push(0, this.levels[f], 0, 0);
    fn(this, f);
    B.pop();
    CTX.b = null;
    CTX.f = 0;
    CTX.grp = null;
    B.occ = 1;
  }
}

// --- wall with openings, built along local x in the current frame ---------
// st: { ext, extPat, int, intPat, timber, plinth:{h,c,pat}, wainscot, trim }
