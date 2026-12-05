import type * as THREE from "three";
import type { Faction } from "../../../sim/types";
import { GoliathRig } from "./rig";
import { GANTRY_STAGES, type GoliathPart } from "./skeleton";

/** The Goliath standing at rest, baked (or only some of its parts: a Gantry stage), cached per side. */
const statics = new Map<string, THREE.BufferGeometry>();
export function goliathStatic(
  f: Faction,
  parts?: readonly GoliathPart[],
): THREE.BufferGeometry {
  const key = `${f}/${parts ? parts.join(",") : "all"}`;
  let g = statics.get(key);
  if (!g) statics.set(key, (g = new GoliathRig(f, false).bake(parts)));
  return g;
}

/** The half-built Goliath on the Gantry's cradle at stage `i` (0 Foundation … 3 Finishing). */
export function gantryStage(f: Faction, i: number): THREE.BufferGeometry {
  return goliathStatic(f, GANTRY_STAGES[i]!);
}
