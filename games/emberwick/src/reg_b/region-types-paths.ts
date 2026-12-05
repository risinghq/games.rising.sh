// ============================================================================
//  Region builders. Structures that need level ground go up before the terrain
//  is baked; everything else is dressed afterwards on the baked ground.
// ============================================================================
import * as THREE from "three";
import { lerp } from "../core/shared.js";
import { CoreBoxCollider, CoreWalkPoly } from "../core/physics.js";
import { CoreEmitter } from "../core/emitters.js";
import { GeomColor } from "../props/context.js";
import { Building } from "../build/building_state.js";
import { addPath } from "../world/ground.js";
import { RegionPoint } from "../reg_a/vegetation-types.js";

interface RegionFireSource {
  p: THREE.Vector3;
  s: number;
  b: Building | null;
  f: number;
  ug: boolean;
  kf: RegionKFire;
  forge: boolean;
}
export interface RegionKFire {
  id: string;
  kind: string;
  x: number;
  y: number;
  z: number;
  s: number;
  lit: boolean;
  b?: Building | null;
  f?: number;
  ug?: boolean;
  zone?: string | null;
  color?: GeomColor;
  int?: number;
  range?: number;
  label?: string;
  memory?: string;
  teach?: boolean;
  locked?: string;
  wayfire?: boolean;
  beacon?: boolean;
  puzzle?: number;
  hidden?: boolean;
  mesh?: THREE.Mesh;
  e?: CoreEmitter;
  base?: number;
  src?: RegionFireSource;
  small?: boolean;
  wasLit?: boolean;
}
export interface RegionKFireOpts {
  s?: number;
  lit?: boolean;
  b?: Building | null;
  f?: number;
  ug?: boolean;
  zone?: string | null;
  color?: GeomColor;
  int?: number;
  range?: number;
  label?: string;
  memory?: string;
  teach?: boolean;
  locked?: string;
  wayfire?: boolean;
  beacon?: boolean;
  hidden?: boolean;
}
export interface RegionStoneSet {
  id: string;
  pts: RegionPoint[];
  y: number;
  up?: boolean;
  strip: RegionPoint[];
  meshes?: THREE.Mesh[];
  anim?: number | null;
  stripW?: CoreWalkPoly;
}
interface RegionWispSpot {
  x: number;
  z: number;
}
export interface RegionLamp {
  id: string;
  x: number;
  y: number;
  z: number;
  lit: boolean;
  glow?: THREE.Mesh;
  e?: CoreEmitter;
}
export interface RegionThorn {
  id: string;
  x: number;
  y: number;
  z: number;
  ry: number;
  w: number;
  mesh: THREE.Mesh;
  col: CoreBoxCollider;
  burnt: boolean;
  burnT?: number | null;
}
export interface RegionKeep {
  x: number;
  z: number;
  r: number;
}
interface RegionSite2 {
  x: number;
  z: number;
}
export interface RegionSite3 extends RegionSite2 {
  y: number;
}
export interface RegionBoardwalk {
  S: RegionPoint[];
  ys: number[];
}
export interface RegionCircleStone {
  k: number;
  a: number;
  x: number;
  z: number;
  fire: RegionKFire;
}
interface RegionStoneCircle extends RegionSite3 {
  stones: RegionCircleStone[];
}
interface RegionHollow extends RegionSite3 {
  braziers: RegionKFire[];
}
interface RegionSites {
  farmHearth: THREE.Vector3;
  stash: THREE.Vector3;
  toadTank: THREE.Vector3;
  watch: RegionSite2;
  barrowMound: RegionSite2;
  gate: RegionSite2;
  cross: RegionSite2;
  ciderShed: RegionSite2;
  toadIsle: RegionSite2;
  catIsle: RegionSite2;
  barrowDoor: RegionSite3;
  sheaf: RegionSite3;
  camp: RegionSite3;
  altar: RegionSite3;
  greatTree: RegionSite3;
  cocoon: RegionSite3;
  bonfire: RegionKFire;
  fenWalk: RegionBoardwalk;
  catWalk: RegionBoardwalk;
  circle: RegionStoneCircle;
  hollow: RegionHollow;
  barrowCurtain: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  downsSheep: [number, number, number, number];
  [key: `bc_${string}`]: RegionKFire;
}
export const KFIRES: RegionKFire[] = []; // fires the lantern can draw from or kindle: {id, kind, x, y, z, s, lit, ...}
export const SITES = {} as RegionSites; // named places the story and the systems refer to
export const STONESETS: RegionStoneSet[] = []; // wisp-raised stepping stones: {id, pts, y, up}
export const WISPSPOTS: RegionWispSpot[] = []; // where wisps drift in the fen
export const LAMPS: RegionLamp[] = []; // Gloamwood wisp-lamps
export const THORNS: RegionThorn[] = []; // bramble walls a flare can burn away
export function kfire(
  id: string,
  kind: string,
  x: number,
  y: number,
  z: number,
  o: RegionKFireOpts = {},
) {
  const f = { id, kind, x, y, z, s: o.s ?? 1, lit: !!o.lit, ...o };
  KFIRES.push(f);
  return f;
}
export const SOUTH_ROAD: RegionPoint[] = [
  [0.5, 9.5],
  [1.5, 22],
  [3, 40],
  [4, 70],
  [5, 100],
  [6, 136],
  [9, 172],
];
export function polyAt(pts: RegionPoint[], z: number) {
  // x of a north-south polyline at z
  for (let i = 0; i < pts.length - 1; i++)
    if (z >= pts[i][1] && z <= pts[i + 1][1])
      return lerp(
        pts[i][0],
        pts[i + 1][0],
        (z - pts[i][1]) / (pts[i + 1][1] - pts[i][1]),
      );
  return pts[z < pts[0][1] ? 0 : pts.length - 1][0];
}
export const GLOAM_PATH: RegionPoint[] = [
  [66.5, 13.5],
  [70, 0],
  [72, -20],
  [78, -34],
  [88, -48],
  [97, -60],
  [105, -72],
  [112, -82],
  [117.5, -86],
];

export function addRegionPaths() {
  addPath(3.6, SOUTH_ROAD);
  addPath(2.6, [
    [5, 93.5],
    [18, 94.5],
    [28.5, 94.5],
  ]); // to Wil's farm
  addPath(2.4, [
    [28.5, 94.5],
    [40, 96],
    [43, 97],
  ]); // and the barn
  addPath(2.2, [
    [5.2, 104],
    [1.5, 106],
  ]); // the Long Field gate
  addPath(3.0, [
    [6, 136],
    [24, 137],
    [40, 138],
    [56, 136.5],
    [74, 135],
    [90, 128],
    [102, 104],
  ]); // east road over the river
  addPath(3.0, [
    [6, 136],
    [-30, 142],
    [-70, 140],
    [-96, 130],
    [-104, 126],
  ]); // west road to the heath
  addPath(3.6, [
    [-60, 9],
    [-80, 8],
  ]); // the west road runs on
  addPath(2.8, [
    [-80, 8],
    [-86, -6],
    [-92, -20],
    [-97, -32],
    [-102, -42],
    [-106, -50],
    [-109, -53],
  ]); // up onto the downs
  addPath(2.4, [
    [-97, -32],
    [-112, -35],
    [-126, -37.5],
    [-131, -38],
  ]); // to the founders' barrow
  addPath(2.8, [
    [-80, 8],
    [-80, 22],
    [-79, 34],
    [-75, 44],
  ]); // down to the fen
  addPath(2.8, [
    [66.5, 13.5],
    [70, 0],
    [72, -20],
  ]); // north from the mill
  addPath(2.0, GLOAM_PATH.slice(2)); // into the Gloamwood
  addPath(2.6, [
    [58, 20],
    [64, 34],
    [70, 48],
    [72, 60],
  ]); // to the orchard
  addPath(2.4, [
    [3.8, -12],
    [6, -26],
    [10, -34],
  ]); // to the north watch
  addPath(2.0, [
    [72, -20],
    [100, -22],
    [124, -18],
  ]); // the ridge path to the east beacon
  addPath(2.0, [
    [-92, -20],
    [-118, -6],
    [-138, 4],
  ]); // and the west beacon
}
