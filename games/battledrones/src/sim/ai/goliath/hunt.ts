// Hunting enemy Goliaths.
import { TICK_RATE, UNITS } from "../../balance";
import { engageable } from "../../combat";
import { knownBuildings } from "../../fog";
import { isLifted, weaponsDown } from "../../goliath";
import { type Command, type Faction, type Unit, type World } from "../../types";
import { dist, domainOf } from "../../world";
import type { AiMode, AiState } from "../commander";
import { USELESS, effectivenessVs } from "../intel";
import { byId, threatValue } from "./measures";
import { memo, type P } from "./memory";
import { underGuns } from "./sites";
import { GOLIATH_AI } from "./tuning";

export interface HuntContext {
  army: Unit[];
  used: Set<number>;
  seen: Unit[];
  enemyHqPos: P;
  mode: AiMode;
  threatened: boolean;
}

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
  const cmds: Command[] = [];
  const m = memo(s);
  // strikes under way: those still on it stay claimed
  for (const [eid, h] of m.hunts) {
    const e = w.units.get(eid);
    if (!e) {
      m.hunts.delete(eid);
      continue;
    }
    h.ids = h.ids.filter((id) => {
      const u = w.units.get(id);
      return !!u && u.order.type === "attack";
    });
    if (
      h.ids.length === 0 &&
      w.tick - h.tick > GOLIATH_AI.huntEvery * TICK_RATE
    )
      m.hunts.delete(eid);
    for (const id of h.ids) ctx.used.add(id);
  }
  if (ctx.threatened) return cmds;
  const known = knownBuildings(w, faction);
  const foes = ctx.seen.filter((e) => !!e.goliath).sort(byId);
  for (const e of foes) {
    const h = m.hunts.get(e.id);
    if (h && w.tick - h.tick < GOLIATH_AI.huntEvery * TICK_RATE) continue;
    const homeGuns =
      dist(e.x, e.y, ctx.enemyHqPos.x, ctx.enemyHqPos.y) <
        GOLIATH_AI.enemyHome && underGuns(known, e, 1);
    if (homeGuns && ctx.mode !== "assault") continue;
    const lifted = isLifted(e);
    const carriers = lifted
      ? e
          .goliath!.lift!.carriers.map((id) => w.units.get(id))
          .filter((c): c is Unit => !!c)
      : [];
    // a carried Goliath: down its weaker Condor (over water, that's the Goliath too)
    const mark = lifted
      ? ([...carriers].sort((a, b) => a.hp - b.hp || a.id - b.id)[0] ?? e)
      : e;
    const domain = domainOf(mark);
    const escortValue = ctx.seen.reduce(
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
      (lifted ? UNITS.condor.cost * 2 : threatValue(e) + escortValue) *
      GOLIATH_AI.huntEdge;
    if (weaponsDown(e).length > 0) need *= GOLIATH_AI.huntWeak;
    need = Math.max(need, GOLIATH_AI.huntMin);
    const armour = UNITS[mark.kind].armor;
    const able = ctx.army
      .filter(
        (u) =>
          !ctx.used.has(u.id) && u.order.type === "idle" && u.kind !== "mender",
      )
      .filter((u) => dist(u.x, u.y, e.x, e.y) <= GOLIATH_AI.huntReach)
      .sort(
        (a, b) =>
          dist(a.x, a.y, e.x, e.y) - dist(b.x, b.y, e.x, e.y) || a.id - b.id,
      );
    // its Menders first (a mended Goliath never goes down): a couple of units that can hit each
    const menders = lifted
      ? []
      : ctx.seen
          .filter((o) => UNITS[o.kind].heal && dist(o.x, o.y, e.x, e.y) <= 4)
          .sort(
            (a, b) =>
              dist(a.x, a.y, e.x, e.y) - dist(b.x, b.y, e.x, e.y) ||
              a.id - b.id,
          )
          .slice(0, 2);
    const onMender = new Map<number, number[]>();
    const strike: Unit[] = [];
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
        .slice(0, GOLIATH_AI.medicHunters);
      for (const u of ids) {
        taken.add(u.id);
        strike.push(u);
      }
      if (ids.length > 0)
        onMender.set(
          md.id,
          ids.map((u) => u.id),
        );
    }
    // then what it takes to bring the Goliath down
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
      strike.push(u);
      v += UNITS[u.kind].cost;
    }
    if (v < need) continue;
    for (const [id, ids] of onMender)
      cmds.push({ type: "attack", faction, unitIds: ids, targetId: id });
    cmds.push({ type: "attack", faction, unitIds: onIt, targetId: mark.id });
    for (const u of strike) ctx.used.add(u.id);
    m.hunts.set(e.id, { tick: w.tick, ids: strike.map((u) => u.id) });
    break; // (one new strike a pass)
  }
  return cmds;
}
