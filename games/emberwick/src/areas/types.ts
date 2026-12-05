// ============================================================================
//  YOUR OWN PLACES — custom areas, written as a few lines of text and built
//  live on top of the valley. One area per text:
//
//    area "Hollyhock Green" at 92, 40 radius 26 title "a hamlet by the river"
//    house cottage "Rose Cottage" at 4, -6 rot 90 hearth lit
//    npc "Old Tam" at 2, -2 look farmer
//      say "Fine evening for it."
//    tree oak at -8, 10 scale 1.2
//    path width 2.4 points 0,0 10,4 20,4
//
//  Positions are metres from the area's centre: the first number is east (+)
//  or west (−), the second south (+) or north (−). rot turns a thing, in
//  degrees: at 0 its front faces south, 90 east, 180 north, 270 west.
//  Indented lines carry on the line above (what people say, what signs read).
//  The editor (20_editor.js) writes this same text, so either can be used.
// ============================================================================
import type * as THREE from "three";
import type { PHYS } from "../core/physics.js";
import type { CARVES, PADS } from "../core/terrain/layout.js";
import type { fadeGroups } from "../core/fade_groups.js";
import type { emitters } from "../core/emitters.js";
import type {
  ANIMS,
  BUBBLERS,
  FIRES,
  SMOKES,
  SPARKLES,
} from "../props/context.js";
import type {
  BUILDINGS,
  Building,
  DOORS,
} from "../core/geometry/building_state.js";
import type { GeomBaseVeg } from "../world/types.js";
import type { CANOPIES, NO_GRASS, PATHS } from "../world/scene.js";
import type { KFIRES } from "../core/kfires.js";
import type { ANIMALS, CHARS } from "../chars/models/parts.js";
import type { Character } from "../chars/character.js";
import type { SPOTS } from "../systems/interaction_state.js";
import type { MAPDOTS } from "../ui/shared.js";
import type { BREAKABLES, REVEALS } from "../magic/magic-types-config.js";
import type { COMBAT } from "../combat/enemy-core/state_stats.js";

export type EditorPoint = [number, number];
export type EditorVec3 = [number, number, number];
export type EditorBounds = { x0: number; x1: number; z0: number; z1: number };
export type EditorScriptRole = "say" | "reply";
export type EditorScriptLine = [EditorScriptRole, string];
export type EditorPropDefault =
  | number
  | string
  | number[]
  | ((variant: string) => number | string | number[])
  | null;
export interface EditorPropSpec {
  t:
    | "num"
    | "int"
    | "enum"
    | "color"
    | "text"
    | "lines"
    | "script"
    | "size"
    | "points"
    | "xy";
  def?: EditorPropDefault;
  min?: number | EditorPoint;
  max?: number | EditorPoint;
  step?: number;
  opts?: string[];
  bare?: boolean;
  none?: boolean;
  label?: string;
  unit?: string;
  role?: EditorScriptRole;
  prop?: string;
  rel?: boolean;
}
export interface EditorProps {
  [key: string]: unknown;
  act?: string;
  arms?: number;
  at?: EditorPoint;
  back?: string;
  brew?: string;
  cloth?: string;
  color?: string;
  colors?: string;
  count?: number;
  depth?: number;
  door?: string;
  fill?: "empty" | "apples" | "cabbage";
  flame?: string;
  floors?: number;
  foes?: string;
  glow?: string;
  goods?: "produce" | "cloth" | "pots" | "none";
  hair?: string;
  hat?: string;
  hearth?: string;
  height?: number;
  inside?: string;
  length?: number;
  level?: string;
  look?: string;
  max?: number;
  mode?: string;
  mutter?: string[];
  points?: EditorPoint[];
  pose?: string;
  radius?: number;
  raise?: number;
  range?: number;
  roam?: number;
  roof?: string;
  roofcolor?: string;
  route?: EditorPoint[];
  rot?: number;
  scale?: number;
  shape?: number;
  shirt?: string;
  size?: number | EditorPoint;
  soft?: number;
  state?: string;
  strength?: number;
  style?: string;
  y?: number;
  talk?: EditorScriptLine[];
  text?: string[];
  title?: string;
  top?: "none" | "apples";
  wall?: string;
  when?: string;
  width?: number;
}
export interface EditorKind {
  name: string;
  label: string;
  desc: string;
  cat: string;
  icon: string;
  variants: string[] | null;
  def: string | null;
  named: boolean;
  rot: boolean;
  scale: EditorPropSpec | null;
  lift: boolean;
  sticky: boolean;
  multi: boolean;
  r: number;
  props: Record<string, EditorPropSpec>;
  order: number;
  clearGrass: number;
  keys: Record<string, EditorPropSpec>;
  korder: string[];
  bare: Record<string, string>;
  alias: Record<string, string>;
  words: string[];
  ground?: ((h: EditorHandle, o: EditorResolved) => void) | null;
  build?: ((h: EditorHandle, o: EditorResolved) => void) | null;
  after?: ((h: EditorHandle, o: EditorResolved) => void) | null;
  pickR?: (P: EditorProps) => number;
  plant?: (o: { variant: string }) => string;
}
export interface EditorHeader {
  name: string;
  x: number;
  z: number;
  r: number;
  title: string;
  line?: number;
}
export interface EditorObject {
  kind: string;
  variant: string | null;
  name: string;
  p: EditorProps;
  line0: number;
  line1: number;
  comment: string;
  bad?: boolean;
  key?: string;
  _named?: number;
}
export interface EditorError {
  line: number;
  c0: number;
  c1: number;
  msg: string;
  warn?: boolean;
}
export interface EditorParsedArea {
  hdr: EditorHeader | null;
  objs: EditorObject[];
  errs: EditorError[];
  line0: number;
}
export interface EditorParseResult extends EditorParsedArea {
  more: EditorParsedArea[];
}
export interface EditorArea {
  id: string;
  text: string;
  hdr: EditorHeader | null;
  objs: EditorObject[];
  errs: EditorError[];
  handles: EditorHandle[];
}
export interface EditorResolved {
  K: EditorKind;
  P: EditorProps;
  name: string;
  variant: string;
  rot: number;
  ry: number;
  s: number;
  lift: number;
  x: number;
  z: number;
  t: number;
  y: number;
  pts?: EditorPoint[];
}
export interface EditorPlant {
  x: number;
  y: number;
  z: number;
  s: number;
  ry: number;
  c: number;
}
export interface EditorNpcCharacter extends Character {
  talkFn?: () => void | Promise<void>;
  wander?: number;
}
export interface EditorHouseStyle {
  size: EditorPoint;
  ext: number;
  extPat: number;
  int: number;
  intPat: number;
  timber: number | null;
  plinth: number | null;
  roof: string;
  roofC: number;
  door: number;
  shutters?: boolean;
  flowers?: boolean;
}
export type EditorWorldLists = {
  cols: typeof PHYS.cols;
  walks: typeof PHYS.walks;
  emitters: typeof emitters;
  fires: typeof FIRES;
  smokes: typeof SMOKES;
  bubblers: typeof BUBBLERS;
  sparkles: typeof SPARKLES;
  anims: typeof ANIMS;
  kfires: typeof KFIRES;
  chars: typeof CHARS;
  animals: typeof ANIMALS;
  spots: typeof SPOTS;
  zones: typeof COMBAT.zones;
  canopies: typeof CANOPIES;
  mapdots: typeof MAPDOTS;
  buildings: typeof BUILDINGS;
  doors: typeof DOORS;
  fades: typeof fadeGroups;
  nograss: typeof NO_GRASS;
  pads: typeof PADS;
  paths: typeof PATHS;
  carves: typeof CARVES;
  reveals: typeof REVEALS;
  breakables: typeof BREAKABLES;
};
export type EditorCapture = EditorWorldLists & { err: unknown };
export type EditorCaptureKey = keyof EditorWorldLists;
export interface EditorHandle {
  area: EditorArea;
  obj: EditorObject;
  sig: string;
  fid: string;
  group: THREE.Group | null;
  cap: EditorCapture | null;
  gcap: EditorCapture | null;
  veg: GeomBaseVeg[];
  pads: unknown[];
  paths: unknown[];
  plants: Map<string, EditorPlant[]>;
  gb: EditorBounds | null;
  grassB: EditorBounds | null;
  bb: EditorBounds | null;
  o?: EditorResolved;
  anchor?: { x: number; y: number; z: number; r: number };
  building?: Building | null;
  fp?: EditorPoint[];
  err?: string | null;
  dead?: boolean;
  y0?: number;
  found?: number;
}
export type EditorToken =
  | { t: "num"; v: number; c0: number; c1: number }
  | { t: "str" | "col"; v: string; c0: number; c1: number }
  | { t: "word"; v: string; raw: string; c0: number; c1: number };
export interface EditorLineTokens {
  toks: EditorToken[];
  comment: { c0: number; text: string } | null;
  err: { c0: number; c1: number; msg: string } | null;
}
export interface EditorSavedArea {
  id?: string;
  text: string;
}
export interface EditorSavedData {
  next?: number;
  cur?: string;
  areas: EditorSavedArea[];
}
function isEditorRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export function parseEditorSavedData(value: unknown): EditorSavedData | null {
  if (!isEditorRecord(value) || !Array.isArray(value.areas)) return null;
  const areas: EditorSavedArea[] = [];
  for (const saved of value.areas as unknown[]) {
    if (!isEditorRecord(saved) || typeof saved.text !== "string") continue;
    areas.push({
      id: typeof saved.id === "string" ? saved.id : undefined,
      text: saved.text,
    });
  }
  return {
    next: typeof value.next === "number" ? value.next : undefined,
    cur: typeof value.cur === "string" ? value.cur : undefined,
    areas,
  };
}
export type EditorParseError = (
  line: number,
  c0: number,
  c1: number,
  msg: string,
  warn?: boolean,
) => void;
export interface EditorAreaManager {
  list: EditorArea[];
  root: THREE.Group | null;
  mat: THREE.Material | null;
  vegMat: THREE.Material | null;
  version: number;
  next: number;
  loaded: boolean;
  saveT: ReturnType<typeof setTimeout> | null;
  cur: string | null;
  saveErr: unknown;
  init(): void;
  boot(): void;
  save(now?: boolean): void;
  byId(id: string): EditorArea | undefined;
  add(text: string): EditorArea;
  remove(a: EditorArea): void;
  setText(a: EditorArea, text: string): boolean;
  handles(): EditorHandle[];
  at(x: number, z: number): EditorArea | null;
  sync(a: EditorArea, quiet?: boolean): EditorArea;
  reground(b: EditorBounds, redo: Set<EditorHandle>): void;
  resolve(h: EditorHandle): EditorResolved;
  groundPass(h: EditorHandle): void;
  buildPass(h: EditorHandle): void;
  unbuild(h: EditorHandle): void;
  destroy(h: EditorHandle): void;
  forgetFires(h: EditorHandle): void;
  settleFolk(a: EditorArea): void;
}

export const AREA_KEY = "emberwick.areas.v1";
export const ACATS = [
  "Buildings",
  "Props",
  "Nature",
  "Fire & light",
  "Folk & beasts",
  "Ground",
  "Danger",
] as const;
