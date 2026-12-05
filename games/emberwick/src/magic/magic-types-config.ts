// ============================================================================
//  WICKCRAFT — the lantern carries fire. Draw from any flame to fill it, kindle
//  dead fires with it, and spend it on spells. Each kind of fire teaches one.
// ============================================================================
import type * as THREE from "three";
import type { CoreEmitter } from "../core/emitters.js";
import type { RegionKFire } from "../core/kfires.js";

type RulesSpellKind = "hearth" | "forge" | "candle" | "wisp";
interface RulesSpell {
  key: number;
  name: string;
  cost: number;
  cd: number;
  kind: RulesSpellKind;
  desc: string;
  color: number;
}
interface RulesDrawing {
  f: RegionKFire;
  t: number;
}
export interface RulesWisp {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  ty: number;
  life: number;
  t: number;
  arrived: boolean;
  e: CoreEmitter;
}
interface RulesRevealState {
  t: number;
  x: number;
  z: number;
  y?: number;
}
interface RulesRing {
  m?: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  e?: CoreEmitter;
  r0?: number;
  r1?: number;
  int?: number;
  dur: number;
  t: number;
}
interface RulesRevealable {
  x: number;
  z: number;
  r?: number;
  show: (k: number, state?: RulesRevealState) => void;
}
export interface RulesBreakable {
  id: string;
  x: number;
  y: number;
  z: number;
  r: number;
  broken: boolean;
  mesh?: THREE.Mesh;
  col?: { off?: boolean };
  cols?: Array<{ off?: boolean }>;
  ug?: boolean;
}
export interface RulesAction {
  verb: string;
  label: string;
  act: () => void;
}
export interface RulesMemory {
  play: (fire: RegionKFire) => Promise<void> | void;
  after?: (fire: RegionKFire) => Promise<void> | void;
}
interface RulesMagicState {
  cd: Record<string, number>;
  drawing: RulesDrawing | null;
  wisps: RulesWisp[];
  rings: RulesRing[];
  rev: RulesRevealState;
  lantern: THREE.Object3D | null;
  core: THREE.Mesh | null;
  lanternE: CoreEmitter | null;
  glowMat: THREE.MeshBasicMaterial | null;
  hiddenK: number;
  tint?: number | null;
}

export const SPELLS: Record<string, RulesSpell> = {
  mend: {
    key: 1,
    name: "Mend",
    cost: 3,
    cd: 1.5,
    kind: "hearth",
    desc: "hearth-warmth that closes hurts and drives out the chill",
    color: 0xffb04a,
  },
  flare: {
    key: 2,
    name: "Flare",
    cost: 2,
    cd: 0.8,
    kind: "forge",
    desc: "a burst of white heat that scatters gloam and burns bramble",
    color: 0xfff0c0,
  },
  reveal: {
    key: 3,
    name: "Reveal",
    cost: 2,
    cd: 2.0,
    kind: "candle",
    desc: "pale candle-light that shows what was hidden",
    color: 0xbfe0ff,
  },
  wisp: {
    key: 4,
    name: "Wisp",
    cost: 3,
    cd: 1.2,
    kind: "wisp",
    desc: "send a wisp-light ahead to light lamps, raise stones and lure gloam",
    color: 0x8affb0,
  },
};
export const SPELL_ORDER: string[] = ["mend", "flare", "reveal", "wisp"];
export const KIND_SPELL: Record<string, string> = {
  hearth: "mend",
  forge: "flare",
  candle: "reveal",
  wisp: "wisp",
};
export const FIRE_COL: Record<string, number[]> = {
  hearth: [0xff8a2a, 0xffb347, 0xff6a1a],
  forge: [0xffd890, 0xfff0c0, 0xffb060],
  candle: [0xffe8b0, 0xfff4d8, 0xffd890],
  ghost: [0x5aa8f8, 0xa8d8ff, 0x3a88e0],
  gloam: [0xb08aff, 0xe0d0ff, 0x8a6aff],
  wisp: [0x7affa0, 0xd0ffd8, 0x4ae880],
  wayfire: [0xff9a3a, 0xffc060, 0xff7a2a],
  beacon: [0xff8a2a, 0xffc04a, 0xff5a1a],
};
export const FIRE_LIGHT: Record<string, number> = {
  hearth: 0xff8c3c,
  forge: 0xffa060,
  candle: 0xffcf8a,
  ghost: 0x8ac8ff,
  gloam: 0xa080ff,
  wisp: 0x6aff9a,
  wayfire: 0xff9a4a,
  beacon: 0xff8a3a,
};
export const MAGIC: RulesMagicState = {
  cd: {},
  drawing: null,
  wisps: [],
  rings: [],
  rev: { t: 0, x: 0, z: 0 },
  lantern: null,
  core: null,
  lanternE: null,
  glowMat: null,
  hiddenK: 0,
};
export const REVEALS: RulesRevealable[] = [];
export const BREAKABLES: RulesBreakable[] = [];
