import { BUILDINGS } from "../balance";
import { nomadStart } from "../goliath";
import { armadaStart } from "../lift";
import { setupLifeline } from "../lifeline";
import { setupSurvival, type SurvivalOptions } from "../modes/survival";
import { setupObjectives } from "../objectives";
import { setupOp } from "../ops";
import { applyOpener, spawnStartUnits, type OpenerId } from "../openers";
import {
  applyMutators,
  applySpawnRank,
  bannedBy,
  makeRules,
  rulesOf,
  type MutatorId,
} from "../rules";
import { FACTIONS, QUARTER, turnPoint, turnTile } from "../sides";
import { dropPoint, stowAboard } from "../transport";
import type { Faction, World } from "../types";
import { createWorld } from "../create-world";
import { spawnBuilding, spawnUnit } from "../world";
import { mapById } from "./catalog";
import { mapBansMutator, type MapDef } from "./def";
import { paintTerrain } from "./terrain";

/**
 * Per-match setup beyond the map itself. Every field is optional and the
 * defaults reproduce the classic skirmish start exactly (tests rely on it).
 */
export interface MatchOptions {
  /** Match seed for deterministic randomness (see rand.ts). Default: the map's seed. */
  seed?: number;
  /** Last Stand: no red base; a wave director attacks blue instead (modes/survival.ts). */
  survival?: SurvivalOptions;
  /** Match mutators for both sides (rules.ts). */
  mutators?: MutatorId[];
  /** Ops: play this scenario (ops.ts) — its own rules, enemy, setup and goals. */
  op?: string;
  /** Quick-start opener per side (see openers.ts). Default: the classic start. */
  openers?: Partial<Record<Faction, OpenerId>>;
  /** Uplink relays and supply drops (objectives.ts). Default: off (the classic skirmish). */
  objectives?: boolean;
}

/**
 * Build a ready-to-play world for a map: terrain, HQs, a starting harvester
 * and a starting Trooper Squad per side.
 */
export function createMapWorld(id: string, opts: MatchOptions = {}): World {
  const def = mapById(id);
  const w = createWorld(def.size, def.size);
  // a four-player map seats four sides; Last Stand and an op on one play blue against red (its terrain is the same)
  const four = def.players === 4 && !opts.survival && !opts.op;
  if (four) w.sides = [...FACTIONS];
  w.mapId = def.id;
  w.biome = def.biome;
  w.seed = (opts.seed ?? def.seed) >>> 0;
  paintTerrain(w, def);
  const [hx, hy] = def.hq;
  const hs = BUILDINGS.hq.size;
  if (four) return setupFourCorners(w, def, opts);
  const rx = def.size - hx - hs;
  const ry = def.size - hy - hs;
  spawnBuilding(w, "hq", "blue", hx, hy);
  spawnBuilding(w, "hq", "red", rx, ry);
  // starting harvester just east of each HQ (mirrored: west of red's)
  spawnUnit(w, "harvester", "blue", hx + hs + 1.5, hy + 1.5);
  spawnUnit(w, "harvester", "red", rx - 1.5, ry + 1.5);
  // every side also starts with a Trooper Squad, on the HQ's other flank
  // (west of blue's, east of red's: the mirror image, snapped onto ground a
  // squad can stand on in the side's own frame)
  const squads = (["blue", "red"] as const).map((f) => {
    const at =
      f === "blue"
        ? { x: hx - 1.5, y: hy + 1.5 }
        : { x: def.size - hx + 1.5, y: def.size - hy - 1.5 };
    const p = dropPoint(w, f, at.x, at.y) ?? at;
    return spawnUnit(w, "trooper", f, p.x, p.y);
  });
  const mutators = (opts.mutators ?? []).filter((m) => !mapBansMutator(def, m));
  if (mutators.length) applyMutators(w, mutators);
  const skirmish = !opts.survival && !opts.op;
  if (skirmish) applyMapRules(w, def);
  if (rulesOf(w).islands) {
    // home land outlives the HQ (it falls, or Nomads never builds one): world.ts onHomeLand
    const tile = (x: number, y: number): [number, number] => [
      x + (hs >> 1),
      y + (hs >> 1),
    ];
    w.rules!.homeTiles = { blue: tile(hx, hy), red: tile(rx, ry) };
  }
  if (skirmish && rulesOf(w).nomads) nomadStart(w); // (the HQs become anchored Goliaths)
  // Goliath Armada: nothing but four Goliaths in the air, each under two Condors (no squad, no opener)
  const armada = skirmish && !!rulesOf(w).armada;
  if (armada) armadaStart(w);
  const starters = armada ? [] : squads;
  for (const u of starters) applySpawnRank(w, u); // (Veterans: it rolls out ranked like every combat unit)
  // Airborne: a Condor and the other two squads, parked round the starting one
  // (the island map's Condor too)
  const extra = rulesOf(w).startUnits;
  if (extra.length)
    for (const u of starters) {
      const ids = spawnStartUnits(w, u.faction, extra, u);
      const condor = ids
        .map((id) => w.units.get(id)!)
        .find((c) => c.kind === "condor");
      if (condor && skirmish && def.startUnits?.includes("condor")) {
        condor.free = true; // the map's, not bought
        if (def.squadAboard) stowAboard(w, condor, u);
      }
    }
  if (skirmish && def.lifeline) setupLifeline(w);
  // openers and map objectives belong to the skirmish; Last Stand and Ops set up their own
  if (skirmish) {
    for (const f of ["blue", "red"] as const) {
      const o = opts.openers?.[f];
      if (o && !armada) applyOpener(w, f, o);
    }
    if (opts.objectives) setupObjectives(w, def.uplinks, def.dropSites);
  }
  if (opts.survival) setupSurvival(w, opts.survival);
  if (opts.op) setupOp(w, opts.op);
  return w;
}

/**
 * A four-player map's start (createMapWorld): an HQ in each corner, blue's at
 * `def.hq` and every other side's blue's turned (sides.ts), each with the
 * classic harvester and Trooper Squad placed as blue's are, turned; then the
 * mutators, openers and objectives as in a duel. Every per-side step runs in
 * canonical side order (blue, red, green, purple), the order ids are handed out in.
 * Skirmish only: Last Stand and the ops are 2-player.
 */
function setupFourCorners(w: World, def: MapDef, opts: MatchOptions): World {
  const S = def.size;
  const [hx, hy] = def.hq;
  const hs = BUILDINGS.hq.size;
  const turned = (f: Faction, x: number, y: number) =>
    turnPoint(QUARTER[f], S, S, x, y);
  for (const f of FACTIONS) {
    const [tx, ty] = turnTile(QUARTER[f], S, S, hx, hy, hs);
    spawnBuilding(w, "hq", f, tx, ty);
  }
  // the starting harvester just east of blue's HQ, and every side's in the same spot turned
  for (const f of FACTIONS) {
    const p = turned(f, hx + hs + 1.5, hy + 1.5);
    spawnUnit(w, "harvester", f, p.x, p.y);
  }
  // the Trooper Squad on the HQ's other flank (snapped onto ground a squad can stand on, in the side's own frame)
  const squads = FACTIONS.map((f) => {
    const at = turned(f, hx - 1.5, hy + 1.5);
    const p = dropPoint(w, f, at.x, at.y) ?? at;
    return spawnUnit(w, "trooper", f, p.x, p.y);
  });
  const mutators = (opts.mutators ?? []).filter((m) => !mapBansMutator(def, m));
  if (mutators.length) applyMutators(w, mutators);
  applyMapRules(w, def);
  if (rulesOf(w).nomads) nomadStart(w);
  const armada = !!rulesOf(w).armada;
  if (armada) armadaStart(w);
  const starters = armada ? [] : squads;
  for (const u of starters) applySpawnRank(w, u);
  const extra = rulesOf(w).startUnits;
  if (extra.length)
    for (const u of starters) spawnStartUnits(w, u.faction, extra, u);
  for (const f of FACTIONS) {
    const o = opts.openers?.[f];
    if (o && !armada) applyOpener(w, f, o);
  }
  if (opts.objectives) setupObjectives(w, def.uplinks, def.dropSites);
  return w;
}

/** The map's own match rules (skirmish): its start units, HQ trickle and free Condors. */
function applyMapRules(w: World, def: MapDef): void {
  if (
    !def.startUnits?.length &&
    def.hqTrickle === undefined &&
    !def.lifeline &&
    !def.islands
  )
    return;
  const r = w.rules ? { ...w.rules } : makeRules([]);
  w.rules = r;
  // (Goliath Armada: the Goliaths' Condors are all a side starts with)
  const extra = r.armada
    ? []
    : (def.startUnits ?? []).filter((k) => !bannedBy(w, k));
  r.startUnits = [
    ...r.startUnits,
    ...extra.filter((k) => !r.startUnits.includes(k)),
  ];
  if (def.hqTrickle !== undefined) r.hqTrickle = def.hqTrickle;
  if (def.lifeline && !bannedBy(w, "condor")) r.lifeline = true;
  if (def.islands) r.islands = true;
}
