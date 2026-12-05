// ============================================================================
//  STORY WORLD — the things the story puts into the valley: Orrin's hats,
//  the fen's wisps, the barrow slab, the cocoon, the Wood's own shape, the
//  toad and the cat, and where everyone stands at each point of the night.
// ============================================================================
import * as THREE from "three";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { Batch } from "../core/geometry/batches.js";
import { B } from "../core/geometry/builder.js";
import { cyl, sph } from "../core/geometry/primitives.js";
import { CoreBoxCollider } from "../core/physics.js";
import { groundAt } from "../core/terrain/ground.js";
import { MET } from "../props/context.js";
import { Building, withLocal } from "../core/geometry/building_state.js";
import {
  RegionCircleStone,
  RegionStoneSet,
  RegionThorn,
} from "../reg_b/region-types-paths.js";
import { RulesBreakable } from "../magic/magic-types-config.js";
import {
  RulesCombatZone,
  RulesEnemy,
  RulesEnemyRing,
} from "../combat/enemy-core/types.js";
import {
  StoryActor,
  StoryAnimal,
  StoryFire,
} from "../story/types-and-helpers.js";

interface StoryHatObj {
  mesh: THREE.Mesh;
  x?: number;
  y?: number;
  z?: number;
  b?: unknown;
  f?: number;
  ug?: boolean;
  hidden?: boolean;
  worn?: boolean;
}
export interface StoryEmitter {
  p: { set(x: number, y: number, z: number): void };
  int: number;
  dynamic?: boolean;
}
interface StoryWisp {
  f: StoryFire;
  home: { x: number; z: number };
  mesh: THREE.Mesh;
  e: StoryEmitter;
  t: number;
  x: number;
  z: number;
  y: number;
  hold: number;
  still: number;
}
interface StorySlab {
  mesh: THREE.Mesh;
  col: CoreBoxCollider;
  y0: number;
  t?: number | null;
  open?: boolean;
}
export interface StoryHart {
  g: THREE.Group;
  mat: THREE.ShaderMaterial;
  head: THREE.Object3D;
  t: number;
  heal: number;
  y: number;
  fade?: number;
  bow?: number;
  dissolve?: { t: number; healed: boolean } | null;
}
interface StoryWorld {
  slab: StorySlab | null;
  cocoon: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null;
  hart: StoryHart | null;
  toad: THREE.Mesh | null;
  cat: StoryAnimal | null;
  carry: THREE.Object3D | null;
  lastFieldAsk: number;
  homeCat?: StoryAnimal;
  saveT: number;
  hintT: number;
  choice?: StoryChoice;
  thomHeart?: THREE.Object3D | null;
}
export type StoryField = { x: number; z: number; bx: number; bz: number };
type StoryChoice = "old" | "wick" | "wood";
export type StoryEnding = "newfire" | "smallfire" | "old" | "wick";
export interface StoryEndingCard {
  eyebrow: string;
  title: string;
  text: string[];
}
interface StoryPutOpts {
  b?: Building | null;
  f?: number;
  y?: number;
  ug?: boolean;
  mode?: string;
  pose?: string | null;
  act?: string | null;
}
export interface StoryHatOpts {
  c?: number;
  b?: unknown;
  f?: number;
  ug?: boolean;
  hidden?: boolean;
}
type StoryRing = RulesEnemyRing;
export type StoryEnemy = RulesEnemy;
export interface StoryWave {
  t: number;
  spawned: number;
  n: number;
  x: number;
  z: number;
  list: StoryEnemy[];
  zone: RulesCombatZone;
}
export interface StoryBattle {
  t: number;
  dur: number;
  next: number;
  slam: number;
  res: () => void;
}
export interface StoryMemory {
  play(f: StoryFire): Promise<void>;
  after?(): Promise<void>;
}
type StoryStoneSet = RegionStoneSet;
type StoryThorn = RegionThorn;
export type StoryBreakable = RulesBreakable;
type StoryCircleStone = RegionCircleStone;
export const HAT_OBJ: Record<string, StoryHatObj> = {}; // id -> { mesh, x, y, z, b, f, ug }
export const WISPS: StoryWisp[] = []; // fen wisps: { f (kfire), home, mesh, e, t, hold }
export const STORY: StoryWorld = {
  slab: null,
  cocoon: null,
  hart: null,
  toad: null,
  cat: null,
  carry: null,
  lastFieldAsk: -99,
  saveT: 0,
  hintT: 0,
};
export const storyMat: {
  surf: THREE.MeshStandardMaterial;
  free: THREE.MeshStandardMaterial;
} = { surf: null!, free: null! };

// ---- small helpers -----------------------------------------------------------------------------------------
export function face(c: StoryActor, t: { x: number; z: number }): void {
  c.face = Math.atan2(t.x - c.x, t.z - c.z);
  if (c.home) c.home.face = c.face;
}
export function putAt(
  c: StoryActor,
  x: number,
  z: number,
  fc: number | null | undefined,
  o: StoryPutOpts = {},
): void {
  c.b = o.b ?? null;
  c.f = o.f ?? 0;
  c.ug = !!o.ug;
  c.x = x;
  c.z = z;
  c.y = o.y ?? groundAt(x, z, 60).h;
  c.smoothY = c.y;
  c.vy = 0;
  if (fc !== undefined && fc !== null) c.face = fc;
  c.home = { x, z, face: c.face };
  c.mode = o.mode ?? "idle";
  c.pose = o.pose ?? "stand";
  if (o.act !== undefined) c.act = o.act;
  c.away = false;
  c.talking = false;
  c.root.position.set(c.x, c.y, c.z);
}
export function remember(c: StoryActor): void {
  c.spawn = {
    x: c.x,
    y: c.y,
    z: c.z,
    face: c.face,
    b: c.b,
    f: c.f,
    pose: c.pose,
    act: c.act ?? null,
    mode: c.mode,
    ug: c.ug,
    sitY: c.sitY ?? 0.46,
    wp: c.wp ?? null,
    circle: c.circle ?? null,
  };
}
export function goHome(c: StoryActor): void {
  const s = c.spawn;
  if (!s) return;
  Object.assign(c, {
    x: s.x,
    y: s.y,
    z: s.z,
    face: s.face,
    b: s.b,
    f: s.f,
    pose: s.pose,
    act: s.act,
    mode: s.mode,
    ug: s.ug,
    sitY: s.sitY,
    wp: s.wp,
    circle: s.circle,
    away: false,
    talking: false,
  });
  c.smoothY = c.y;
  c.home = { x: s.x, z: s.z, face: s.face };
  c.wpi = 0;
}
export function hatMesh(
  c: number = 0x3a2a6a,
  band: number = 0xc79b3e,
  pat: number = PAT.NOISE,
): THREE.BufferGeometry {
  const b = new Batch();
  withLocal(() => {
    B.to(b);
    B.occ = 0;
    cyl(0, 0, 0, 0.27, 0.28, 0.025, 14, c, pat);
    cyl(0, 0.02, 0, 0.0, 0.16, 0.46, 10, c, pat, { rx: -0.18 });
    cyl(0, 0.03, 0, 0.165, 0.17, 0.05, 10, band, PAT.METAL);
    sph(0.0, 0.43, -0.08, 0.035, MET.gold, 0, { det: 0, em: 0.8 });
  });
  return b.toGeometry();
}
