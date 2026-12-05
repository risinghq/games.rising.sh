import * as THREE from "three";
import type { Faction, UnitKind } from "../../sim/types";
import { TEAMS, cachedDef, type ModelDef } from "./model-kit";
import { UNIT_MODELS } from "./unit-models";

export function unitDef(kind: UnitKind, f: Faction): ModelDef {
  return cachedDef(`u/${f}/${kind}`, () => UNIT_MODELS[kind](TEAMS[f]));
}

/** Longest side of each unit in tiles (as the painted sprites were sized), before the 3D readability bump. */
const UNIT_SIZE: Record<UnitKind, number> = {
  harvester: 1.15,
  scout: 0.85,
  stinger: 0.95,
  "flak-crawler": 1.0,
  mortar: 1.15,
  mastodon: 1.45,
  lancer: 1.05,
  wasp: 1.0,
  raptor: 1.15,
  hornet: 1.5,
  mender: 0.85,
  // (a squad's formation spans about its radius × 2: the robots are modelled at map scale, see unitScale)
  trooper: 0.8,
  "rocket-squad": 0.8,
  sniper: 0.7,
  condor: 1.5,
  // (shoulders and pauldrons: it stands over twice as tall, see goliath.ts)
  goliath: 2.05,
};
/** Robot infantry is built at map scale (tiles): formations sized to the squad's radius. */
const MAP_SCALE = new Set<UnitKind>(["trooper", "rocket-squad", "sniper"]);
/** Units read a touch bigger than their footprint in 3D, as in any RTS. */
const UNIT_BUMP = 1.12;
const scales = new Map<UnitKind, number>();

/** Uniform scale that brings a unit model to its intended size on the map. */
export function unitScale(kind: UnitKind): number {
  let s = scales.get(kind);
  if (s === undefined && MAP_SCALE.has(kind)) scales.set(kind, (s = 1));
  if (s === undefined) {
    const d = unitDef(kind, "blue");
    const box = d.hull.boundingBox!.clone();
    if (d.turret)
      box.union(
        d.turret.boundingBox!.clone().translate(new THREE.Vector3(...d.mount)),
      );
    // (moving parts count too: the Flak Crawler's legs are most of its footprint)
    for (const p of Object.values(d.parts ?? {}))
      if (!p.parent)
        box.union(
          p.geo.boundingBox!.clone().translate(new THREE.Vector3(...p.at)),
        );
    const size = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    s = (UNIT_SIZE[kind] / size) * UNIT_BUMP;
    scales.set(kind, s);
  }
  return s;
}
