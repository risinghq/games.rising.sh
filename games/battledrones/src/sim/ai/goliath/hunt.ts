// Hunting enemy Goliaths.
import { TICK_RATE, UNITS } from "../../balance";
import { engageable } from "../../combat";
import { knownBuildings } from "../../fog";
import { isLifted, weaponsDown } from "../../goliath";
import type { Command, Faction, Unit, World } from "../../types";
import { dist, domainOf } from "../../world";
import type { AiMode, AiState } from "../commander";
import { USELESS, effectivenessVs } from "../intel";
import { byId, threatValue } from "./measures";
import { memo, type P } from "./memory";
import { underGuns } from "./sites";
import { GOLIATH_AI } from "./tuning";

interface HuntContext {
  army: Unit[];
  used: Set<number>;
  seen: Unit[];
  enemyHqPos: P;
  mode: AiMode;
  threatened: boolean;
}

type Memo = ReturnType<typeof memo>;

/**
 * Strikes on enemy Goliaths (always in sight): for each (by id), idle units
 * within GOLIATH_AI.huntReach that can hurt it and get at it, worth
 * GOLIATH_AI.huntEdge times what it can still do (threatValue, plus the
 * escort round it; less while a weapon is down), go for it — those that can
 * hit aircraft take its Menders first. One carried by Condors is struck
 * through its weaker Condor. Not one dug in under its own base's guns
 * (that's a wave's job), and not while our base is under attack. Strikers
 * stay on it (goliathHolds) until it, or they, are done.
 */
export function huntGoliaths(
  w: World,
  faction: Faction,
  s: AiState,
  ctx: HuntContext,
): Command[] {
  const m = memo(s);
  holdStrikes(w, m, ctx.used);
  if (ctx.threatened) return [];
  const known = knownBuildings(w, faction);
  const foes = ctx.seen.filter((e) => !!e.goliath).sort(byId);
  for (const e of foes) {
    const h = m.hunts.get(e.id);
    if (h && w.tick - h.tick < GOLIATH_AI.huntEvery * TICK_RATE) continue;
    if (ctx.mode !== "assault" && homeGuarded(e, ctx.enemyHqPos, known))
      continue;
    const cmds = strikeOn(w, faction, e, ctx);
    if (!cmds) continue;
    m.hunts.set(e.id, { tick: w.tick, ids: [...cmds.strikers] });
    return cmds.orders;
  }
  return [];
}

/** Strikes under way: those still on it stay claimed; an empty one lapses. */
function holdStrikes(w: World, m: Memo, used: Set<number>): void {
  for (const [eid, h] of m.hunts) {
    if (!w.units.has(eid)) {
      m.hunts.delete(eid);
      continue;
    }
    h.ids = h.ids.filter((id) => w.units.get(id)?.order.type === "attack");
    if (
      h.ids.length === 0 &&
      w.tick - h.tick > GOLIATH_AI.huntEvery * TICK_RATE
    )
      m.hunts.delete(eid);
    for (const id of h.ids) used.add(id);
  }
}

function homeGuarded(e: Unit, hq: P, known: ReturnType<typeof knownBuildings>) {
  return (
    dist(e.x, e.y, hq.x, hq.y) < GOLIATH_AI.enemyHome && underGuns(known, e, 1)
  );
}

/** The orders for one strike on `e` and who it takes, or null when we can't afford it. */
function strikeOn(
  w: World,
  faction: Faction,
  e: Unit,
  ctx: HuntContext,
): { orders: Command[]; strikers: number[] } | null {
  const lifted = isLifted(e);
  const mark = markOf(w, e, lifted);
  const need = strikeNeed(e, lifted, ctx.seen);
  const able = ableNear(ctx, e);
  const menders = lifted ? [] : mendersOf(e, ctx.seen);
  const onMender = menderStrikes(w, able, menders);
  const taken = new Set([...onMender.values()].flat());
  const onIt = markStrike(w, able, taken, mark, need);
  if (!onIt) return null;
  const orders: Command[] = [];
  for (const [id, ids] of onMender)
    orders.push({ type: "attack", faction, unitIds: ids, targetId: id });
  orders.push({ type: "attack", faction, unitIds: onIt, targetId: mark.id });
  const strikers = [...taken, ...onIt];
  for (const id of strikers) ctx.used.add(id);
  return { orders, strikers };
}

/** A carried Goliath is downed through its weaker Condor (over water, that's the Goliath too). */
function markOf(w: World, e: Unit, lifted: boolean): Unit {
  if (!lifted) return e;
  const carriers = e
    .goliath!.lift!.carriers.map((id) => w.units.get(id))
    .filter((c): c is Unit => !!c);
  return carriers.sort((a, b) => a.hp - b.hp || a.id - b.id)[0] ?? e;
}

/** The unit value a strike on `e` must bring. */
function strikeNeed(e: Unit, lifted: boolean, seen: Unit[]): number {
  const escort = seen.reduce(
    (v, o) =>
      o.id !== e.id &&
      !o.goliath &&
      UNITS[o.kind].dps > 0 &&
      dist(o.x, o.y, e.x, e.y) <= 6
        ? v + UNITS[o.kind].cost
        : v,
    0,
  );
  let need =
    (lifted ? UNITS.condor.cost * 2 : threatValue(e) + escort) *
    GOLIATH_AI.huntEdge;
  if (weaponsDown(e).length > 0) need *= GOLIATH_AI.huntWeak;
  return Math.max(need, GOLIATH_AI.huntMin);
}

/** Idle unclaimed fighters within reach of `e`, nearest first. */
function ableNear(ctx: HuntContext, e: Unit): Unit[] {
  return ctx.army
    .filter(
      (u) =>
        !ctx.used.has(u.id) && u.order.type === "idle" && u.kind !== "mender",
    )
    .filter((u) => dist(u.x, u.y, e.x, e.y) <= GOLIATH_AI.huntReach)
    .sort(
      (a, b) =>
        dist(a.x, a.y, e.x, e.y) - dist(b.x, b.y, e.x, e.y) || a.id - b.id,
    );
}

/** Its two nearest Menders (a mended Goliath never goes down). */
function mendersOf(e: Unit, seen: Unit[]): Unit[] {
  return seen
    .filter((o) => UNITS[o.kind].heal && dist(o.x, o.y, e.x, e.y) <= 4)
    .sort(
      (a, b) =>
        dist(a.x, a.y, e.x, e.y) - dist(b.x, b.y, e.x, e.y) || a.id - b.id,
    )
    .slice(0, 2);
}

/** A couple of units that can hit each Mender, by Mender id. */
function menderStrikes(
  w: World,
  able: Unit[],
  menders: Unit[],
): Map<number, number[]> {
  const onMender = new Map<number, number[]>();
  const taken = new Set<number>();
  for (const md of menders) {
    const ids = able
      .filter(
        (u) =>
          !taken.has(u.id) &&
          effectivenessVs(u.kind, UNITS[md.kind].armor, domainOf(md)) >=
            USELESS &&
          engageable(w, u, md.id),
      )
      .slice(0, GOLIATH_AI.medicHunters)
      .map((u) => u.id);
    for (const id of ids) taken.add(id);
    if (ids.length > 0) onMender.set(md.id, ids);
  }
  return onMender;
}

/** The nearest untaken units worth `need` that can hurt and reach `mark`, or null if too few. */
function markStrike(
  w: World,
  able: Unit[],
  taken: Set<number>,
  mark: Unit,
  need: number,
): number[] | null {
  const armour = UNITS[mark.kind].armor;
  const domain = domainOf(mark);
  let v = 0;
  const onIt: number[] = [];
  for (const u of able) {
    if (v >= need) break;
    if (
      taken.has(u.id) ||
      effectivenessVs(u.kind, armour, domain) < USELESS ||
      !engageable(w, u, mark.id)
    )
      continue;
    onIt.push(u.id);
    v += UNITS[u.kind].cost;
  }
  return v < need ? null : onIt;
}
