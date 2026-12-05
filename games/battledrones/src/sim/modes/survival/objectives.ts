import { UNITS } from "../../balance";
import { isInfantry, unitSeenBy } from "../../infantry";
import type { Building, Unit, World } from "../../types";
import { buildingCenter, dist, distToBuilding, hqOf } from "../../world";
import type { SurvivalState, WaveTheme } from "../../survival-types";

export interface Objective {
  id: number;
  x: number;
  y: number;
  /** Harvesters move: they get chased with an attack order. */
  mobile: boolean;
}

const PRODUCTION = new Set([
  "fab-plant",
  "airpad",
  "assembly-bay",
  "tech-lab",
  "depot",
]);
const DEFENCES = new Set(["turret", "sam-site"]);

/** Nearest defender building matching `filter` to (x, y). */
export function nearestBuilding(
  w: World,
  s: SurvivalState,
  x: number,
  y: number,
  filter?: (b: Building) => boolean,
): Objective | null {
  let best: Objective | null = null;
  let bestD = Infinity;
  for (const b of w.buildings.values()) {
    if (b.faction !== s.defender || (filter && !filter(b))) continue;
    const d = distToBuilding(b, x, y);
    if (d < bestD) {
      bestD = d;
      const c = buildingCenter(b);
      best = { id: b.id, x: c.x, y: c.y, mobile: false };
    }
  }
  return best;
}

export function nearestHarvester(
  w: World,
  s: SurvivalState,
  x: number,
  y: number,
): Objective | null {
  let best: Objective | null = null;
  let bestD = Infinity;
  for (const u of w.units.values()) {
    if (u.faction !== s.defender || u.kind !== "harvester") continue;
    const d = dist(u.x, u.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = { id: u.id, x: u.x, y: u.y, mobile: true };
    }
  }
  return best;
}

/**
 * Where a wave unit goes. The director knows where the base is (it's a
 * siege, not a scouting game). Air raids hunt harvesters, artillery shells
 * the defences, columns and bot swarms overrun the nearest structure,
 * bosses go for the HQ.
 */
export function objective(
  w: World,
  s: SurvivalState,
  theme: WaveTheme,
  x: number,
  y: number,
): Objective | null {
  const any = () => nearestBuilding(w, s, x, y);
  const hq = () => {
    const b = hqOf(w, s.defender);
    if (!b) return null;
    const c = buildingCenter(b);
    return { id: b.id, x: c.x, y: c.y, mobile: false };
  };
  switch (theme) {
    case "air":
      return (
        nearestHarvester(w, s, x, y) ??
        nearestBuilding(w, s, x, y, (b) => PRODUCTION.has(b.kind)) ??
        any()
      );
    case "artillery":
      return nearestBuilding(w, s, x, y, (b) => DEFENCES.has(b.kind)) ?? any();
    case "mixed":
      return (
        nearestBuilding(w, s, x, y, (b) => PRODUCTION.has(b.kind)) ?? any()
      );
    case "boss":
      return hq() ?? any();
    case "armour":
    case "swarm":
      return any();
  }
}

export function orderWaveUnit(u: Unit, obj: Objective | null): void {
  if (!obj) return;
  const st = UNITS[u.kind];
  const hitsGround = st.targets === "ground" || st.targets === "both";
  u.path = null;
  u.autoTargetId = null;
  if (obj.mobile && hitsGround) u.order = { type: "attack", targetId: obj.id };
  else u.order = { type: "attackMove", x: obj.x, y: obj.y };
}

/**
 * What a wave Sniper Team should shoot: the nearest defender ground unit it
 * can see within sight + 2 tiles, squads first (a rail-rifle barely
 * scratches armour and does next to nothing to buildings).
 */
export function sniperPrey(
  w: World,
  s: SurvivalState,
  u: Unit,
): Objective | null {
  const reach = UNITS[u.kind].sight + 2;
  let best: Objective | null = null;
  let bestScore = Infinity;
  for (const o of w.units.values()) {
    if (o.faction !== s.defender || UNITS[o.kind].domain !== "ground") continue;
    const d = dist(o.x, o.y, u.x, u.y);
    if (d > reach || !unitSeenBy(w, u.faction, o)) continue;
    const score = d - (isInfantry(o.kind) ? 4 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = { id: o.id, x: o.x, y: o.y, mobile: true };
    }
  }
  return best;
}

/** Nearest ally a support unit should shadow (`ground`: walkers only), and how far it is. */
export function nearestBuddy(
  w: World,
  u: Unit,
  ground: boolean,
): { buddy: Unit | null; d: number } {
  let buddy: Unit | null = null;
  let bestD = Infinity;
  for (const o of w.units.values()) {
    if (o.faction !== u.faction || o.id === u.id || o.kind === "sniper")
      continue;
    const ot = UNITS[o.kind].targets;
    if (ot !== "ground" && ot !== "both") continue;
    if (ground && UNITS[o.kind].domain !== "ground") continue;
    const d = dist(o.x, o.y, u.x, u.y);
    if (d < bestD) {
      bestD = d;
      buddy = o;
    }
  }
  return { buddy, d: bestD };
}
