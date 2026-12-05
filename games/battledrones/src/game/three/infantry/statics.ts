import type * as THREE from "three";
import type { Faction } from "../../../sim/types";
import { CONDOR_BAY } from "../model-kit";
import { RIDER_SCALE, SquadRig } from "./rig";
import { J, SPECS, type BotKind } from "./spec";

/** A squad standing at ease in formation, baked into one plain geometry (the model gallery, unitDef). */
export function squadStatic(kind: BotKind, f: Faction): THREE.BufferGeometry {
  return new SquadRig(kind, f, 1).bake();
}

/** One robot standing at ease (or only some of its joints: a half-built one), in its own space. */
export function botStatic(
  kind: BotKind,
  f: Faction,
  joints?: number[],
  seed = 2,
): THREE.BufferGeometry {
  const rig = new SquadRig(kind, f, seed);
  const r = rig.bots[0]!.b[J.root]!;
  r.position.set(0, 0, 0);
  r.rotation.set(0, 0, 0);
  return rig.bake([0], joints);
}

/** Robot height (tiles) for bars and labels. */
export function botHeight(kind: BotKind): number {
  const s = SPECS[kind];
  return (s.hipY + s.waist + s.neck + 0.06) * s.size;
}

/**
 * Seats for a squad riding in the Condor's bay — `side` 0 the port bench, 1
 * starboard — facing across the bay, in a group that undoes the Condor's
 * model scale `s` (so tiles, relative to the Condor's body), for a rig
 * scaled by RIDER_SCALE (seat() does that).
 */
export function baySeats(
  kind: BotKind,
  side: number,
  s: number,
): { x: number; y: number; z: number; yaw: number }[] {
  const B = CONDOR_BAY;
  const n = SPECS[kind].n;
  const k = s / RIDER_SCALE;
  const step = Math.min(0.14, (B.z1 - B.z0 - 0.03) / n);
  const z0 = (B.z0 + B.z1) / 2 - (step * (n - 1)) / 2;
  const sx = side ? 1 : -1;
  const out: { x: number; y: number; z: number; yaw: number }[] = [];
  for (let i = 0; i < n; i++)
    out.push({
      x: sx * B.benchX * k,
      y: B.floor * k,
      z: (z0 + i * step) * k,
      yaw: (sx * Math.PI) / 2,
    });
  return out;
}
