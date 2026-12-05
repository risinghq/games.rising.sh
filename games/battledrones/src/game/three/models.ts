import * as THREE from "three";
import type { BuildingKind, Faction } from "../../sim/types";
import { BUILDING_MODELS } from "./building-models";
import { modelMesh } from "./materials";
import { TEAMS, cachedDef, type ModelDef } from "./model-kit";
import {
  chuteGeo,
  crateModel,
  podModel,
  podOpenModel,
  rubbleGeo,
  scrapPileGeo,
  uplinkModel,
} from "./prop-models";

export { unitDef } from "./unit-scale";
export { unitScale } from "./unit-scale";
export { modelMesh } from "./materials";

/**
 * Every vehicle, aircraft, building and map objective as a procedural
 * low-poly model in the game's painted style: weathered gunmetal, royal-blue
 * (or crimson) team panels, amber lights. Units point north (-Z) with their
 * origin on the ground at the hull centre; buildings sit centred on their
 * footprint. Turrets, heads, dishes and rotors are separate parts so they
 * can track targets and spin.
 *
 * Readability rules (phone first): every unit shows a solid patch of team
 * colour on top (fenders, turret roof, wing panels, rotor ducts), main armour
 * blocks get a chamfered, highlighted top edge, and parts are shaded darker
 * toward their base so they separate from each other and from the ground
 * even when shadows are off.
 *
 * World units are tiles (1 = one map tile).
 *
 * The parts live in model-kit (palette and helpers), unit-models,
 * building-models and prop-models; unit-scale sizes units on the map. This
 * module caches their definitions and builds scene-graph instances.
 */

export interface ModelInstance {
  root: THREE.Group;
  /** The body (rotates with the hull facing). */
  body: THREE.Group;
  turret: THREE.Object3D | null;
  rotors: { obj: THREE.Object3D; axis: "y" | "z"; speed: number }[];
  cargo: THREE.Mesh | null;
  /** The Condor's ramp (pivoting at its hinge), else null. */
  ramp: THREE.Object3D | null;
  /** The model's further moving parts by name (ModelDef.parts), each a pivot holding its mesh. */
  parts: Record<string, THREE.Object3D>;
  def: ModelDef;
}

export function buildingDef(kind: BuildingKind, f: Faction): ModelDef {
  return cachedDef(`b/${f}/${kind}`, () => BUILDING_MODELS[kind](TEAMS[f]));
}

export function uplinkDef(): ModelDef {
  return cachedDef("obj/uplink", uplinkModel);
}

export function crateDef(): ModelDef {
  return cachedDef("obj/crate", crateModel);
}

export function podDef(f: Faction, open = false): ModelDef {
  return cachedDef(`pod/${f}/${open}`, () =>
    (open ? podOpenModel : podModel)(TEAMS[f]),
  );
}

let chute: THREE.BufferGeometry | null = null;
export function chuteGeometry(): THREE.BufferGeometry {
  return (chute ??= chuteGeo());
}

const rubbles = new Map<string, THREE.BufferGeometry>();
export function rubbleGeometry(
  size: number,
  variant: number,
): THREE.BufferGeometry {
  const key = `${size}/${variant}`;
  let g = rubbles.get(key);
  if (!g) {
    g = rubbleGeo(size, variant + 1);
    rubbles.set(key, g);
  }
  return g;
}

/** Scrap pile looks per side (a handful, picked by wreck id). */
const PILE_VARIANTS = 4;

/** A scrap pile (see scrapPileGeo) as a model: what render/wrecks.ts draws for a Goliath's scattered salvage. */
export function pileDef(f: Faction, variant: number): ModelDef {
  const v = ((variant % PILE_VARIANTS) + PILE_VARIANTS) % PILE_VARIANTS;
  return cachedDef(`pile/${f}/${v}`, () => ({
    hull: scrapPileGeo(v + 1, TEAMS[f]),
    mount: [0, 0, 0],
    muzzle: [0, 0.2, 0],
    rotors: [],
    height: 0.3,
  }));
}

/** Build a scene-graph instance of a model (geometry shared). */
export function instance(d: ModelDef, shadows = true): ModelInstance {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(modelMesh(d.hull, shadows));
  let turret: THREE.Object3D | null = null;
  if (d.turret) {
    turret = new THREE.Group();
    turret.position.set(...d.mount);
    turret.add(modelMesh(d.turret, shadows));
    body.add(turret);
  }
  const rotors = d.rotors.map((r) => {
    const obj = modelMesh(r.geo, false);
    obj.position.set(...r.at);
    body.add(obj);
    return { obj, axis: r.axis, speed: r.speed };
  });
  let cargo: THREE.Mesh | null = null;
  if (d.cargo) {
    cargo = modelMesh(d.cargo, shadows);
    cargo.visible = false;
    body.add(cargo);
  }
  let ramp: THREE.Object3D | null = null;
  if (d.ramp) {
    ramp = new THREE.Group();
    ramp.position.set(...d.ramp.hinge);
    ramp.add(modelMesh(d.ramp.geo, shadows));
    body.add(ramp);
  }
  const parts: Record<string, THREE.Object3D> = {};
  for (const [name, p] of Object.entries(d.parts ?? {})) {
    const g = new THREE.Group();
    g.position.set(...p.at);
    g.add(modelMesh(p.geo, shadows));
    (p.parent ? parts[p.parent]! : body).add(g);
    parts[name] = g;
  }
  return { root, body, turret, rotors, cargo, ramp, parts, def: d };
}
