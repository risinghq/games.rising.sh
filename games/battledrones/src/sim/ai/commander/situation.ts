import { nearestScrapTile } from "../../economy";
import { knownBuildings } from "../../fog";
import { goliathsOf, isAnchored } from "../../goliath";
import { infantryArmy } from "../../rules";
import { isMulti } from "../../sides";
import type {
  Building,
  BuildingKind,
  Faction,
  Unit,
  UnitKind,
  World,
} from "../../types";
import { buildingCenter, dist, hqOf } from "../../world";
import { airliftActive, offHomeLand } from "../airlift";
import { enemyGantryBuilds, lostHome, noteHome } from "../goliath";
import { seenEnemies } from "../intel";
import {
  COMBAT_KINDS,
  DEFENSE_RADIUS,
  HOME_ALARM_VALUE,
  mirror,
  value,
} from "./common";
import { homeOf, pickFocus, raidersAt } from "./focus";
import { DIFFICULTY, type AiState, type Difficulty } from "./strategy";
import { findThreats, observeEnemy, type Threat } from "./threats";

type Point = { x: number; y: number };

/** What one decision pass knows about its side: its forces, its base, the enemy's, and what threatens it. */
export interface Situation {
  diff: (typeof DIFFICULTY)[Difficulty];
  hq: ReturnType<typeof hqOf>;
  f: World["factions"][Faction];
  mine: Unit[];
  myBuildings: Building[];
  harvesters: Unit[];
  army: Unit[];
  airlifts: boolean;
  armyValue: number;
  infantryWar: boolean;
  count: (k: UnitKind) => number;
  queued: (k: UnitKind) => number;
  have: (k: UnitKind) => number;
  has: (k: BuildingKind) => boolean;
  goliaths: Unit[];
  seen: ReturnType<typeof seenEnemies>;
  /** Where our HQ stands, or stood. */
  origin: Point;
  baseGoliath: Unit | undefined;
  /** The base: the HQ, else our first dug-in Goliath, else where the HQ stood. */
  hqC: Point;
  islandMap: boolean;
  /** Armed intruders near our buildings and harvesters, nearest the base first. */
  threats: Threat[];
  atHome: Threat[];
  raidValue: number;
  threatened: boolean;
  focus: Faction | null;
  enemyHome: Point;
  ourSide: (tx: number, ty: number) => boolean;
  /** Where the economy needs defending: the mined field, shaded toward home. */
  guardPoint: Point;
  enemyHqPos: Point;
}

export function assess(w: World, faction: Faction, s: AiState): Situation {
  const hq = hqOf(w, faction);
  const diff = DIFFICULTY[s.difficulty];
  const f = w.factions[faction];
  const mine = [...w.units.values()].filter((u) => u.faction === faction);
  const myBuildings = [...w.buildings.values()].filter(
    (b) => b.faction === faction,
  );
  const harvesters = mine.filter((u) => u.kind === "harvester");
  // (island maps: squads holding an island relay, or stranded on one, are the airlift's — ai/airlift/ —
  // never counted toward a wave they can't walk to)
  const army = mine.filter(
    (u) => COMBAT_KINDS.includes(u.kind) && !offHomeLand(w, faction, u),
  );
  const airlifts = airliftActive(w, faction, s);
  const armyValue = value(army);
  const count = (k: UnitKind) => mine.filter((u) => u.kind === k).length;
  // (Goliaths are their own planner's, never the army's: ai/goliath.ts)
  const goliaths = goliathsOf(w, faction).sort((a, b) => a.id - b.id);
  // (squads training at an anchored Goliath count as queued too)
  const queued = (k: UnitKind) =>
    myBuildings.reduce(
      (n, b) => n + b.queue.filter((q) => q.kind === k).length,
      0,
    ) +
    goliaths.reduce(
      (n, g) => n + g.goliath!.queue.filter((q) => q.kind === k).length,
      0,
    );
  const have = (k: UnitKind) => count(k) + queued(k);
  const has = (k: BuildingKind) => myBuildings.some((b) => b.kind === k);

  const seen = seenEnemies(w, faction); // through fog and Sniper concealment alike
  observeEnemy(s, seen, enemyGantryBuilds(w, faction).length);

  // where our HQ stands, or stood (Nomads: where our Goliath started): the enemy's home is its
  // mirror image, and that stays put (a free-for-all's: the focus rival's corner, homeOf)
  const origin = hq ? buildingCenter(hq) : lostHome(w, faction, s);
  if (hq) noteHome(s, origin);
  const multi = isMulti(w);
  // the base: the HQ, else (lost, or Nomads) our first dug-in Goliath, else where the HQ stood
  const baseGoliath = hq ? undefined : goliaths.find(isAnchored);
  const hqC = baseGoliath ? { x: baseGoliath.x, y: baseGoliath.y } : origin;
  // island maps: the two landmasses meet only at the bridges, and a field on
  // the enemy's side of them is theirs to defend, not ours to mine
  const islandMap = !!w.rules?.islands;
  // --- threats: armed intruders near our buildings, harvesters or Uplinks ---
  const threats = findThreats(w, faction, seen, myBuildings, harvesters);
  // (where our base is, for the raid tally below: the HQ, else a dug-in Goliath, else where the HQ stood)
  const home0 = hq ? origin : (goliaths.find(isAnchored) ?? origin);
  // a free-for-all: who we're out to beat this pass (a raid on our base turns us on the raider)
  const focus = multi
    ? pickFocus(w, faction, s, origin, raidersAt(w, threats, home0))
    : null;
  const enemyHome = focus
    ? homeOf(w, faction, focus, origin)
    : mirror(w, origin.x, origin.y);
  const ourSide = (tx: number, ty: number) =>
    dist(tx + 0.5, ty + 0.5, hqC.x, hqC.y) <=
    dist(tx + 0.5, ty + 0.5, enemyHome.x, enemyHome.y);
  const nearestField = nearestScrapTile(w, hqC.x, hqC.y, faction);
  const activeField =
    nearestField && (!islandMap || ourSide(nearestField.x, nearestField.y))
      ? nearestField
      : null;
  /** Where the economy needs defending: the mined field, shaded toward home. */
  const guardPoint = activeField
    ? {
        x: activeField.x + 0.5 + Math.sign(hqC.x - activeField.x - 0.5) * 1.5,
        y: activeField.y + 0.5 + Math.sign(hqC.y - activeField.y - 0.5) * 1.5,
      }
    : hqC;

  threats.sort(
    (a, b) => dist(a.x, a.y, hqC.x, hqC.y) - dist(b.x, b.y, hqC.x, hqC.y),
  );
  // (a Goliath counts for what it can still fire: ai/goliath.ts threatValue)
  const atHome = threats.filter(
    (t) => dist(t.x, t.y, hqC.x, hqC.y) <= DEFENSE_RADIUS,
  );
  const raidValue = atHome.reduce((v, t) => v + t.value, 0);
  const threatened = raidValue >= HOME_ALARM_VALUE;
  const enemyHqKnown = knownBuildings(w, faction).find(
    (b) => b.kind === "hq" && (!focus || b.faction === focus),
  );
  const enemyHqPos = enemyHqKnown
    ? { x: enemyHqKnown.tx + 1.5, y: enemyHqKnown.ty + 1.5 }
    : enemyHome;
  return {
    diff,
    hq,
    f,
    mine,
    myBuildings,
    harvesters,
    army,
    airlifts,
    armyValue,
    infantryWar: infantryArmy(w, faction),
    count,
    queued,
    have,
    has,
    goliaths,
    seen,
    origin,
    baseGoliath,
    hqC,
    islandMap,
    threats,
    atHome,
    raidValue,
    threatened,
    focus,
    enemyHome,
    ourSide,
    guardPoint,
    enemyHqPos,
  };
}
