// ============================================================================
//  THE GLOAM — cold shadows that drift out of the wild places after dark and
//  go for your lantern. Warmth is your health; fire is your weapon.
// ============================================================================
import type * as THREE from "three";
import type { GloamMaterial } from "./gloam-material.js";

export interface RulesEnemyStats {
  hp: number;
  speed: number;
  r: number;
  dmg: number;
  rate: number;
  reach: number;
  size: number;
  h: number;
}

export interface RulesCombatZone {
  id?: string;
  x: number;
  z: number;
  r: number;
  max: number;
  types?: string[];
  water?: boolean;
  inside?: boolean;
  when?: () => boolean;
}

export interface RulesEnemyOptions {
  hp?: number;
  zone?: RulesCombatZone | string;
  ug?: boolean;
}

interface RulesEnemyRing {
  a: number;
  sp: number;
  cx: number;
  cz: number;
  r: number;
}

export interface RulesEnemy {
  type: string;
  T: RulesEnemyStats;
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  hp: number;
  hpMax: number;
  atkT: number;
  stag: number;
  hitT: number;
  t: number;
  home: { x: number; z: number };
  zone?: RulesCombatZone | string;
  g: THREE.Group;
  mat: GloamMaterial;
  alive: boolean;
  fade: number;
  ug: boolean;
  ry: number;
  lure: unknown;
  boss?: boolean;
  bossScale?: number;
  vulnerable?: boolean;
  phase?: number;
  slamT?: number;
  spawnT?: number;
  vulnT?: number;
  homeX?: number;
  homeZ?: number;
  shroud?: THREE.Mesh<THREE.IcosahedronGeometry, GloamMaterial>;
  dieT?: number;
  bossShrugT?: number;
  homeward?: boolean;
  ring?: RulesEnemyRing | null;
  lunge?: number;
}

export interface RulesSafeCircle {
  x: number;
  z: number;
  r: number;
  village?: boolean;
}

interface RulesSlamDecal {
  mesh: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  x: number;
  y: number;
  z: number;
  r: number;
  warn: number;
  dmg: number;
  t: number;
  fired?: boolean;
}

interface RulesBoltDecal {
  bolt: true;
  x: number;
  y: number;
  z: number;
  e: RulesEnemy;
  t: number;
}

type RulesCombatDecal = RulesSlamDecal | RulesBoltDecal;

export interface RulesCombatState {
  enemies: RulesEnemy[];
  down: boolean;
  regenT: number;
  spawnT: number;
  zones: RulesCombatZone[];
  hurtFx: number;
  calm: boolean;
  boss: RulesEnemy | null;
  decals: RulesCombatDecal[];
  kills: number;
  villageOpen?: boolean;
  faintHook?: (() => void) | null;
}
