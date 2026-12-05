import { OBJECTIVES, UNITS } from "../../balance";
import { isInfantry } from "../../infantry";
import type {
  Building,
  Domain,
  Faction,
  Unit,
  UnitKind,
  World,
} from "../../types";
import { buildingCenter, dist, domainOf } from "../../world";
import { GOLIATH_AI, threatValue } from "../goliath";
import { unitAntiAir } from "../intel";
import { DEFENSE_RADIUS } from "./common";
import type { AiState } from "./strategy";

export interface Threat {
  id: number;
  x: number;
  y: number;
  kind: UnitKind;
  /** Where it is now (a Goliath on a lift is in the air). */
  domain: Domain;
  /** What it's worth as a threat (ai/goliath.ts threatValue: a Goliath by what it can still fire). */
  value: number;
}

/** Visible armed enemy units (and the Menders keeping them going) close to our buildings or harvesters. */
export function findThreats(
  w: World,
  faction: Faction,
  seen: Unit[],
  myBuildings: Building[],
  harvesters: Unit[],
): Threat[] {
  const out: Threat[] = [];
  for (const u of seen) {
    if (UNITS[u.kind].dps <= 0 && !UNITS[u.kind].heal) continue;
    const nearBuilding = myBuildings.some((b) => {
      const c = buildingCenter(b);
      return dist(u.x, u.y, c.x, c.y) <= DEFENSE_RADIUS;
    });
    const nearHarvester = harvesters.some((h) => dist(u.x, u.y, h.x, h.y) <= 6);
    const nearUplink = w.objectives.uplinks.some(
      (l) =>
        l.owner === faction &&
        dist(u.x, u.y, l.x, l.y) <= OBJECTIVES.uplink.radius + 2,
    );
    if (nearBuilding || nearHarvester || nearUplink)
      out.push({
        id: u.id,
        x: u.x,
        y: u.y,
        kind: u.kind,
        domain: domainOf(u),
        value: threatValue(u),
      });
  }
  return out;
}

/**
 * Tally the enemy units we can see (`seen`: fog and Sniper concealment
 * applied) by domain, heavy armour, anti-air (in Flak, aaWeight) and robot
 * infantry. An enemy Goliath counts as GOLIATH_AI.heavyWeight heavy units
 * (the Rocket Squads, Lancers and Hornets that answer it come with that),
 * with the anti-air of the weapons it can fire now; one taking shape on a
 * Gantry (`gantryBuilds`, public) pre-arms the counters.
 */
export function observeEnemy(s: AiState, seen: Unit[], gantryBuilds = 0): void {
  let air = 0;
  let ground = 0;
  let heavy = gantryBuilds * GOLIATH_AI.gantryWeight;
  let aa = 0;
  let infantry = 0;
  for (const u of seen) {
    if (u.kind === "harvester") continue;
    if (domainOf(u) === "air")
      air +=
        u.kind === "hornet"
          ? 2
          : u.kind === "scout"
            ? 0.3
            : u.kind === "condor"
              ? 0.5
              : 1;
    else ground++;
    if (u.goliath) heavy += GOLIATH_AI.heavyWeight;
    else if (UNITS[u.kind].armor === "heavy") heavy++;
    aa += unitAntiAir(u).weight;
    if (isInfantry(u.kind)) infantry++;
  }
  // ratchet up quickly, decay slowly (~1 min half-life at 2s decisions) —
  // a glimpse of a wasp pack should keep informing production for a while
  s.seenAir = Math.max(air, s.seenAir * 0.97);
  s.seenGround = Math.max(ground, s.seenGround * 0.97);
  s.seenHeavy = Math.max(heavy, s.seenHeavy * 0.97);
  s.seenAA = Math.max(aa, s.seenAA * 0.97);
  s.seenInfantry = Math.max(infantry, s.seenInfantry * 0.97);
}
