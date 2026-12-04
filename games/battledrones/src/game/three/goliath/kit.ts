import type * as THREE from "three";
import type { Faction } from "../../../sim/types";
import { ModelBuilder, type Vec3 } from "../builder";
import { AMBER, TEAMS } from "../model-kit";
import type { GoliathJoint, GoliathPart } from "./skeleton";

export type Team = (typeof TEAMS)[Faction];

export interface Part {
  joint: GoliathJoint;
  part: GoliathPart;
  geo: THREE.BufferGeometry;
}

/** Records a finished builder as a part on a joint. */
export type AddPart = (joint: GoliathJoint, part: GoliathPart, b: ModelBuilder) => void;

/** Mech parts: per-part grade, so stacked armour separates at a glance. */
export const pb = () => new ModelBuilder({ grade: 0.24 });

export function lamp(b: ModelBuilder, at: Vec3, s = 0.035): void {
  b.box(s, s * 0.8, s, at, AMBER, { glow: 1 });
}
