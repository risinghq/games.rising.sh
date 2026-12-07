// ============================================================================
//  Characters: procedural humanoids & animals, NPC behaviours, companions
// ============================================================================
import type * as THREE from "three";
import type { CoreVec3 } from "../core/shared.js";
import type { Building } from "../core/geometry/building-state.js";

export interface ActorLook {
  skin?: number;
  hair?: number;
  hairStyle?: string;
  beard?: string;
  beardC?: number;
  brow?: number;
  shirt?: number;
  sleeve?: number;
  sleeve2?: number;
  pants?: number;
  boots?: number;
  belt?: number;
  cloak?: number;
  hat?: string;
  hatC?: number;
  apron?: number;
  dress?: number;
  mail?: boolean;
  build?: string;
  item?: string;
  ears?: string;
  horns?: boolean;
  hornC?: number;
  tail?: boolean;
  back?: string;
  hip?: string;
  chest?: string;
}
export interface ActorLookFull extends ActorLook {
  skin: number;
  hair: number;
  hairStyle: string;
  shirt: number;
  pants: number;
  boots: number;
  belt: number;
  build: string;
}
export interface ActorRig {
  root: THREE.Group;
  hips: THREE.Group;
  body: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  blob: THREE.Object3D;
  item?: THREE.Group;
  orb?: THREE.Vector3;
  legH: number;
  torsoH: number;
  headY: number;
  tw: number;
  look: ActorLookFull;
}
export interface ActorHome {
  x: number;
  z: number;
  face: number;
}
export interface ActorCircle {
  x: number;
  z: number;
  r: number;
  sp: number;
  a: number;
  rest?: number;
  pause?: number;
}
export interface ActorSpawn {
  x: number;
  y: number;
  z: number;
  face: number;
  b: Building | null;
  f: number;
  pose: string;
  act: string | null;
  mode: string;
  ug: boolean;
  sitY: number;
  wp: number[][] | null;
  circle: ActorCircle | null;
  away?: boolean;
}
export interface ActorNpcSpec {
  id: string;
  name: string;
  title?: string;
  x: number;
  z: number;
  y?: number;
  face?: number;
  look?: ActorLook;
  r?: number;
  talk?: boolean;
  free?: boolean;
  ug?: boolean;
  pose?: string;
  act?: string | null;
  sitY?: number;
  lieYaw?: number;
  lines?: string[];
  amb?: string[];
  mode?: string;
  wp?: number[][];
  circle?: ActorCircle;
  b?: Building | null;
  f?: number;
  verb?: string;
  [key: string]: unknown;
}
interface ActorOrbit {
  x: number;
  z: number;
  y?: number;
  r: number;
  sp: number;
  a: number;
  ph?: number;
}
export interface ActorAnimal {
  kind: string;
  root: THREE.Group;
  parts: Record<string, THREE.Group>;
  ug: boolean;
  x: number;
  y: number;
  z: number;
  ry: number;
  t: number;
  wait: number;
  dir: number;
  tx?: number;
  tz?: number;
  area?: [number, number, number, number];
  orbit?: ActorOrbit;
  run?: [CoreVec3, CoreVec3];
  chase?: boolean;
  sleep?: boolean;
  b?: Building | null;
  f?: number;
  floorY?: number;
  hidden?: boolean;
  gone?: boolean;
}
export interface ActorEntity {
  id: string;
  name: string;
  title: string;
  x: number;
  y: number;
  z: number;
  smoothY: number;
  face: number;
  r: number;
  speed: number;
  t: number;
  seed: number;
  pose: string;
  mode: string;
  lines: string[];
  lineIdx: number;
  amb: string[] | null;
  ambT: number;
  talking: boolean;
  talkable: boolean;
  fixed?: boolean;
  fixedTalk?: boolean;
  home: ActorHome;
  b: Building | null;
  f: number;
  ug: boolean;
  act?: string | null;
  sitY?: number;
  wp?: number[][] | null;
  wpi?: number;
  wait?: number;
  circle?: ActorCircle | null;
  follow?: number;
  followD?: number;
  away?: boolean;
  gone?: boolean;
  ghost?: boolean;
  echo?: boolean;
  down?: boolean;
  hidden?: boolean;
  spawn?: ActorSpawn | null;
  verb?: string;
  warmth: number;
  warmthMax: number;
  root: THREE.Object3D;
  animate(dt: number): void;
  head(out?: THREE.Vector3): THREE.Vector3;
}
export interface ActorInB {
  x: number;
  y: number;
  z: number;
  face: number;
  b: Building;
  f: number;
}
