import * as THREE from "three";
import type { BuildingKind, Faction } from "../../../sim/types";
import type { SquadRig } from "../../three/infantry";
import { setVariant, type Variant } from "../../three/materials";
import type { ModelInstance } from "../../three/models";
import type { GantryView, GoliathView } from "../goliath";

export interface UnitView {
  kind: "unit";
  m: ModelInstance;
  air: boolean;
  hover: boolean;
  face: number;
  aim: number;
  recoil: number;
  lastFired: number;
  phase: number;
  dustT: number;
  /** Rendered ground position (tiles) and body position/height. */
  gx: number;
  gy: number;
  bh: number;
  /** Smoothed terrain pitch/roll and aircraft bank. */
  pitch: number;
  roll: number;
  bank: number;
  visible: boolean;
  variant: Variant;
  rank: number;
  /** Chevron pop-in (1 = settled). */
  chevronPop: number;
  /** Model height (bars and labels sit above it). */
  top: number;
  scale: number;
  /** Robot infantry: the squad's rig (its root is m.root and m.body). */
  squad: SquadRig | null;
  /** The Condor's bay, ramp and hover. */
  condor: CondorView | null;
  /** A Goliath's rig and everything it shows (render/goliath.ts; its root is m.root). */
  goliath: GoliathView | null;
  /** Sim position at the last sync (a squad's death blast is matched against it). */
  sx: number;
  sy: number;
  /** The Flak Crawler's walk: where its legs are in the stride, and how far they swing (0 standing, 1 walking). */
  gait?: { phase: number; amp: number };
}

export interface CondorView {
  /** Riders' group in the body, undoing the model scale (tiles). */
  bay: THREE.Group;
  /** A seated rig per squad aboard, by unit id, and the bench it sits on. */
  riders: Map<number, { rig: SquadRig; side: number }>;
  /** Ramp open 0–1; come down to the drop height 0–1; next downwash puff (ms). */
  ramp: number;
  low: number;
  washT: number;
  /** It just dropped its squads (or took one aboard): it holds low with the ramp down while they jump clear (ms). */
  hold: number;
  /** The bay lights spilling out of the open ramp onto the ground (a child of the root). */
  pool: THREE.Mesh;
  poolMat: THREE.MeshBasicMaterial;
  /** Climbed above its flying height (tiles) to carry a Goliath on its cables. */
  lift: number;
}

export interface BuildingView {
  kind: "building";
  m: ModelInstance;
  bkind: BuildingKind;
  faction: Faction;
  face: number;
  recoil: number;
  lastFired: number;
  smokeT: number;
  size: number;
  /** Footprint's top-left tile. */
  tx: number;
  ty: number;
  cx: number;
  cy: number;
  base: number;
  visible: boolean;
  /** Can the local player see (part of) its footprint right now? Else it is drawn as last seen. */
  seen: boolean;
  /** Health ratio as last seen (live while seen): the fog of war hides the rest. */
  hp: number;
  variant: Variant;
  warmUntil: number;
  top: number;
  /** Roof heights over the middle of the footprint (see roofOf). */
  roof: Float32Array;
  /** A Gantry's build stages, crane and lights (render/goliath.ts). */
  gantry: GantryView | null;
}

export type View3 = UnitView | BuildingView;

/** Switch a view to a material variant, once per change. */
export function applyVariant(
  v: UnitView | BuildingView,
  variant: Variant,
): void {
  if (v.variant === variant) return;
  v.variant = variant;
  setVariant(v.m.root, variant);
}
