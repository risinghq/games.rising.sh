// A scripted skirmish player for blue (tools/beginner.ts, the on-ramp harness):
// one look at the battle every few seconds, a fixed build list, factories
// kept busy, harvesters topped up, the army pulled onto attackers near the
// base, never a calldown, an Uplink or a crate, and an all-in push once the
// army is big enough (and late enough). Sees only what blue has seen.
import {
  createAiState,
  tickAi,
  type Difficulty,
  type StrategyName,
} from "../src/sim/ai/commander";
import { BUILDINGS, TICK_RATE, UNITS } from "../src/sim/balance";
import {
  canPlaceBuilding,
  nearestReachableResource,
  unitBlocker,
} from "../src/sim/economy";
import { isVisible, knownBuildings } from "../src/sim/fog";
import { createMapWorld } from "../src/sim/maps";
import { pickAiOpener, type OpenerId } from "../src/sim/openers";
import { step } from "../src/sim/sim";
import type {
  Building,
  BuildingKind,
  Command,
  Unit,
  UnitKind,
  World,
} from "../src/sim/types";
import { buildingCenter, dist, hqOf } from "../src/sim/world";

export interface PlayerProfile {
  /** Seconds between looks at the battle. */
  every: number;
  /** Buildings, in order (an opener's factory counts as built). */
  build: BuildingKind[];
  /** Harvesters it keeps. */
  harvesters: number;
  /** Production orders per look (a novice queues one thing, then looks away). */
  ordersPerLook: number;
  /** Earliest attack (s) and the army it waits for (combat units). */
  attackFrom: number;
  attackUnits: number;
}

const FULL_BUILD: BuildingKind[] = [
  "fab-plant",
  "airpad",
  "turret",
  "tech-lab",
  "turret",
];

export const PROFILES: Record<string, PlayerProfile> = {
  /** A first-week phone player: slow, never techs, one order per look, attacks at 8:00. */
  novice: {
    every: 4,
    build: ["fab-plant", "turret", "airpad"],
    harvesters: 3,
    ordersPerLook: 1,
    attackFrom: 480,
    attackUnits: 12,
  },
  /** A patient beginner: slow looks but steady macro, turrets, attacks at 7:00 with 12+ units. */
  beginner: {
    every: 3,
    build: FULL_BUILD,
    harvesters: 4,
    ordersPerLook: 9,
    attackFrom: 420,
    attackUnits: 12,
  },
  /** A decent player: looks every second and attacks with 8+ units from the start. */
  decent: {
    every: 1,
    build: FULL_BUILD,
    harvesters: 4,
    ordersPerLook: 9,
    attackFrom: 0,
    attackUnits: 8,
  },
};

/** What the player keeps between looks. */
interface PlayerState {
  /** Index into the build list. */
  bi: number;
  attacking: boolean;
}

/** One look at the battle: what blue sees, what it can spend, the orders it gives. */
interface Look {
  w: World;
  p: PlayerProfile;
  hq: Building;
  hqC: Point;
  myB: Building[];
  harv: Unit[];
  army: Unit[];
  /** The rally point, a quarter of the way from the HQ to the map centre. */
  front: Point;
  scrap: number;
  orders: number;
  cmds: Command[];
}

interface Point {
  x: number;
  y: number;
}

/** A scripted player for blue (see the header). */
export function scriptedPlayer(p: PlayerProfile): (w: World) => Command[] {
  const s: PlayerState = { bi: 0, attacking: false };
  const every = Math.round(p.every * TICK_RATE);
  return (w) => {
    if (w.tick % every !== 0) return [];
    const l = lookAt(w, p);
    if (!l) return [];
    construct(l, s);
    tendHarvesters(l);
    const foes = visibleFoes(w);
    produce(l, foes);
    commandArmy(l, s, foes);
    return l.cmds;
  };
}

function lookAt(w: World, p: PlayerProfile): Look | null {
  const hq = hqOf(w, "blue");
  if (!hq) return null;
  const hqC = buildingCenter(hq);
  const mine = [...w.units.values()].filter((u) => u.faction === "blue");
  return {
    w,
    p,
    hq,
    hqC,
    myB: [...w.buildings.values()].filter((b) => b.faction === "blue"),
    harv: mine.filter((u) => u.kind === "harvester"),
    army: mine.filter((u) => u.kind !== "harvester" && UNITS[u.kind].dps > 0),
    front: towardCentre(w, hqC, 0.25),
    scrap: w.factions.blue.scrap,
    orders: p.ordersPerLook,
    cmds: [],
  };
}

function towardCentre(w: World, c: Point, t: number): Point {
  return {
    x: c.x + (w.width / 2 - c.x) * t,
    y: c.y + (w.height / 2 - c.y) * t,
  };
}

/** Construction: place a ready building, or start the next one on the list. */
function construct(l: Look, s: PlayerState): void {
  const pending = l.w.factions.blue.pending;
  if (pending?.ready) l.cmds.push(placeCommand(l, pending.kind));
  else if (!pending) startNext(l, s);
}

/** Place where a phone's placement ghost suggests: turrets at the front, the rest near the HQ. */
function placeCommand(l: Look, k: BuildingKind): Command {
  const anchor = k === "turret" ? l.front : towardCentre(l.w, l.hqC, 0.1);
  const best = nearestSite(l.w, k, anchor);
  return best
    ? { type: "placeBuilding", faction: "blue", ...best }
    : { type: "cancelBuilding", faction: "blue" };
}

function nearestSite(
  w: World,
  k: BuildingKind,
  anchor: Point,
): { tx: number; ty: number } | null {
  const size = BUILDINGS[k].size;
  let best: { tx: number; ty: number } | null = null;
  let bd = Infinity;
  for (let ty = 0; ty < w.height; ty++)
    for (let tx = 0; tx < w.width; tx++) {
      const d = Math.hypot(tx + size / 2 - anchor.x, ty + size / 2 - anchor.y);
      if (d < bd && canPlaceBuilding(w, "blue", k, tx, ty)) {
        bd = d;
        best = { tx, ty };
      }
    }
  return best;
}

function startNext(l: Look, s: PlayerState): void {
  const build = l.p.build;
  const has = (k: BuildingKind) => l.myB.some((b) => b.kind === k);
  // skip what the opener gave (only a kind's first place on the list)
  while (
    s.bi < build.length &&
    has(build[s.bi]!) &&
    build.indexOf(build[s.bi]!) === s.bi
  )
    s.bi++;
  const next = build[s.bi];
  if (!next) return;
  const req = BUILDINGS[next].requires;
  if (l.scrap < BUILDINGS[next].cost || (req && !req.some(has))) return;
  l.cmds.push({ type: "startBuilding", faction: "blue", building: next });
  l.scrap -= BUILDINGS[next].cost;
  s.bi++;
}

/** Economy: keep the harvester count, send idle ones back to work. */
function tendHarvesters(l: Look): void {
  const { w, p, hq } = l;
  if (
    l.harv.length + hq.queue.length < p.harvesters &&
    l.scrap >= UNITS.harvester.cost
  ) {
    l.orders--;
    l.cmds.push({
      type: "produce",
      faction: "blue",
      buildingId: hq.id,
      unit: "harvester",
    });
    l.scrap -= UNITS.harvester.cost;
  }
  for (const h of l.harv) {
    if (h.order.type !== "idle") continue;
    const r = nearestReachableResource(w, h.x, h.y, "blue");
    if (r)
      l.cmds.push({
        type: "harvest",
        faction: "blue",
        unitIds: [h.id],
        x: r.x + 0.5,
        y: r.y + 0.5,
      });
  }
}

/** Red combat units blue can see now. */
function visibleFoes(w: World): Unit[] {
  return [...w.units.values()].filter(
    (u) =>
      u.faction === "red" &&
      UNITS[u.kind].dps > 0 &&
      isVisible(w, "blue", Math.floor(u.x), Math.floor(u.y)),
  );
}

/** Production: one deep, a sensible mix, anti-air once aircraft show up. */
function produce(l: Look, foes: Unit[]): void {
  const seenAir = foes.filter((u) => UNITS[u.kind].domain === "air").length;
  for (const b of l.myB) {
    if (b.queue.length >= 1 || l.orders <= 0) continue;
    const kind = unitFor(l, b.kind, seenAir);
    if (!kind || unitBlocker(l.w, "blue", kind) || l.scrap < UNITS[kind].cost)
      continue;
    l.cmds.push({
      type: "produce",
      faction: "blue",
      buildingId: b.id,
      unit: kind,
    });
    l.scrap -= UNITS[kind].cost;
    l.orders--;
    if (!b.rally)
      l.cmds.push({
        type: "rally",
        faction: "blue",
        buildingId: b.id,
        x: l.front.x,
        y: l.front.y,
      });
  }
}

function unitFor(
  l: Look,
  building: BuildingKind,
  seenAir: number,
): UnitKind | null {
  const count = (k: UnitKind) => l.army.filter((u) => u.kind === k).length;
  if (building === "airpad")
    return seenAir > count("raptor") + count("flak-crawler")
      ? "raptor"
      : "wasp";
  if (building !== "fab-plant") return null;
  if (seenAir > 0 && count("flak-crawler") < 1 + Math.ceil(seenAir / 2))
    return "flak-crawler";
  if (unitBlocker(l.w, "blue", "mastodon")) return "stinger";
  return GROUND_MIX[l.army.length % 3]!;
}

const GROUND_MIX: UnitKind[] = ["mastodon", "lancer", "stinger"];

/** Attack: late and all-in; regroup at home when the push is spent. */
function commandArmy(l: Look, s: PlayerState, foes: Unit[]): void {
  const { w, p, army } = l;
  if (
    !s.attacking &&
    w.tick >= p.attackFrom * TICK_RATE &&
    army.length >= p.attackUnits
  )
    s.attacking = true;
  if (s.attacking && army.length < Math.max(3, p.attackUnits / 3))
    s.attacking = false;
  const move = armyMove(l, s.attacking, threats(l, foes));
  if (move.unitIds.length)
    l.cmds.push({ type: "attackMove", faction: "blue", ...move });
}

/** Visible foes within 12 tiles of a blue building (or 9 of a harvester), nearest first. */
function threats(l: Look, foes: Unit[]): { u: Unit; d: number }[] {
  return foes
    .map((u) => ({
      u,
      d: Math.min(
        ...l.myB.map((b) =>
          dist(u.x, u.y, buildingCenter(b).x, buildingCenter(b).y),
        ),
        ...l.harv.map((h) => dist(u.x, u.y, h.x, h.y) + 3),
      ),
    }))
    .filter((e) => e.d < 12)
    .sort((a, b) => a.d - b.d);
}

function armyMove(
  l: Look,
  attacking: boolean,
  near: { u: Unit; d: number }[],
): { unitIds: number[]; x: number; y: number } {
  const ids = (keep: (u: Unit) => boolean) =>
    l.army.filter(keep).map((u) => u.id);
  const first = near[0]?.u;
  if (first && near.reduce((v, e) => v + UNITS[e.u.kind].cost, 0) >= 300)
    // the base is under attack: everyone home (even mid-push)
    return {
      unitIds: ids((u) => idle(u) || dist(u.x, u.y, first.x, first.y) > 14),
      x: first.x,
      y: first.y,
    };
  if (attacking) return { unitIds: ids(idle), ...enemyHq(l) };
  if (first) return { unitIds: ids(idle), x: first.x, y: first.y };
  const { front } = l;
  return {
    unitIds: ids((u) => idle(u) && dist(u.x, u.y, front.x, front.y) > 5),
    x: front.x,
    y: front.y,
  };
}

const idle = (u: Unit) => u.order.type === "idle" && u.autoTargetId === null;

/** The enemy HQ if blue has seen it, else the mirror of its own. */
function enemyHq(l: Look): Point {
  const k = knownBuildings(l.w, "blue").find((b) => b.kind === "hq");
  return k
    ? { x: k.tx + 1.5, y: k.ty + 1.5 }
    : { x: l.w.width - l.hqC.x, y: l.w.height - l.hqC.y };
}

export interface PlayerMatch {
  map: string;
  ai: StrategyName;
  opener: OpenerId;
  winner: string;
  min: number;
}

export function playerMatch(
  profile: PlayerProfile,
  map: string,
  ai: StrategyName,
  diff: Difficulty,
  opener: OpenerId,
  seed: number,
  maxMin = 25,
): PlayerMatch {
  const w = createMapWorld(map, {
    seed,
    objectives: true,
    openers: { blue: opener, red: pickAiOpener(ai, seed, "red") },
  });
  const red = createAiState(ai, diff, seed * 3 + 1);
  const blue = scriptedPlayer(profile);
  for (let i = 0; i < maxMin * 60 * TICK_RATE && !w.winner; i++)
    step(w, [...blue(w), ...tickAi(w, "red", red)]);
  return {
    map,
    ai,
    opener,
    winner: w.winner ?? "draw",
    min: w.tick / TICK_RATE / 60,
  };
}
