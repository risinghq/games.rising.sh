import { BUILDINGS, TICK_RATE, UNITS } from "../balance";
import { wavesSurvived } from "../modes/survival";
import type { BuildingKind, UnitKind, World } from "../types";
import { carrierOf } from "../transport";
import { hqOf } from "../world";
import {
  isAchieveGoal,
  type Goal,
  type GoalEval,
  type OpDef,
  type OpsState,
} from "./types";

export const secsOf = (w: World): number => w.tick / TICK_RATE;

export function fmtClock(secs: number): string {
  const s = Math.max(0, Math.ceil(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export const fmtNum = (n: number): string =>
  Math.floor(n).toLocaleString("en-US");

const kindName = (k: UnitKind | BuildingKind): string =>
  k in UNITS ? UNITS[k as UnitKind].name : BUILDINGS[k as BuildingKind].name;
export const kindPlural = (k: UnitKind | BuildingKind, n: number): string =>
  n === 1 ? kindName(k) : `${kindName(k)}s`;

/** Living members of a protect goal's group, and how many there were (squads aboard a Condor count). */
function protectCount(
  w: World,
  st: OpsState,
  g: Extract<Goal, { type: "protect" }>,
): { alive: number; total: number } {
  if (g.tag) {
    const ids = st.tags[g.tag] ?? [];
    const alive = ids.filter(
      (id) => w.units.has(id) || w.buildings.has(id) || carrierOf(w, id),
    ).length;
    return { alive, total: ids.length };
  }
  let alive = 0;
  if (g.kind)
    for (const e of [
      ...w.units.values(),
      ...w.buildings.values(),
      ...[...w.units.values()].flatMap((u) => u.passengers ?? []),
    ])
      if (e.faction === st.player && e.kind === g.kind) alive++;
  return { alive, total: Math.max(alive, g.min) };
}

/** Evaluate one goal against the world right now (pure). */
export function evalGoal(w: World, st: OpsState, g: Goal): GoalEval {
  const t = secsOf(w);
  const stats = w.factions[st.player].stats;
  switch (g.type) {
    case "destroyHq": {
      const hq = hqOf(w, st.enemy);
      return {
        state: hq ? "pending" : "done",
        label: "Enemy HQ",
        value: hq ? `${Math.ceil((hq.hp / BUILDINGS.hq.hp) * 100)}%` : "down",
        progress: hq ? 1 - hq.hp / BUILDINGS.hq.hp : 1,
      };
    }
    case "destroy": {
      const n = st.killed[g.kind] ?? 0;
      return {
        state: n >= g.count ? "done" : "pending",
        label: kindPlural(g.kind, 2),
        value: `${Math.min(n, g.count)}/${g.count}`,
        progress: Math.min(1, n / g.count),
      };
    }
    case "survive":
      return {
        state: t >= g.secs ? "done" : "pending",
        label: "Hold",
        value: fmtClock(g.secs - t),
        progress: Math.min(1, t / g.secs),
      };
    case "waves": {
      const n = wavesSurvived(w);
      return {
        state: n >= g.count ? "done" : "pending",
        label: "Waves",
        value: `${Math.min(n, g.count)}/${g.count}`,
        progress: Math.min(1, n / g.count),
      };
    }
    case "deliver": {
      const n = stats.scrapHarvested;
      return {
        state: n >= g.scrap ? "done" : "pending",
        label: "Scrap",
        value: `${fmtNum(Math.min(n, g.scrap))}/${fmtNum(g.scrap)}`,
        progress: Math.min(1, n / g.scrap),
      };
    }
    case "protect": {
      const { alive, total } = protectCount(w, st, g);
      return {
        state: alive >= g.min ? "ok" : "failed",
        label: g.short ?? kindPlural(g.kind ?? "turret", 2),
        value: `${alive}/${total}`,
        progress: total ? alive / total : 0,
      };
    }
    case "within":
      return {
        state: t > g.secs ? "failed" : "ok",
        label: "Time",
        value: fmtClock(g.secs - t),
        progress: Math.max(0, 1 - t / g.secs),
      };
    case "maxLosses": {
      const n = g.kind
        ? (st.lost[g.kind] ?? 0)
        : g.buildings
          ? stats.buildingsLost
          : stats.unitsLost;
      return {
        state: n > g.n ? "failed" : "ok",
        label: "Lost",
        value: `${n}/${g.n}`,
        progress: g.n > 0 ? Math.min(1, n / g.n) : n > 0 ? 1 : 0,
      };
    }
  }
}

/** Plain-language goal text for the briefing and the objective list. */
export function goalText(g: Goal, asStar = false): string {
  switch (g.type) {
    case "destroyHq":
      return "Destroy the enemy HQ";
    case "destroy":
      return `Destroy ${g.count} enemy ${kindPlural(g.kind, g.count)}`;
    case "survive":
      return `Hold out for ${fmtClock(g.secs)}`;
    case "waves":
      return `Survive ${g.count} waves`;
    case "deliver":
      return `Deliver ${fmtNum(g.scrap)} scrap`;
    case "protect":
      return g.label;
    case "within":
      return asStar
        ? `Finish in under ${fmtClock(g.secs)}`
        : `Before the clock hits ${fmtClock(g.secs)}`;
    case "maxLosses": {
      const what = g.kind
        ? kindPlural(g.kind, g.n)
        : g.buildings
          ? g.n === 1
            ? "building"
            : "buildings"
          : g.n === 1
            ? "unit"
            : "units";
      return g.n === 0
        ? `Lose no ${g.kind ? kindPlural(g.kind, 2) : g.buildings ? "buildings" : "units"}`
        : `Lose ${g.n} ${what} or fewer`;
    }
  }
}

/** The objective as one line: "Destroy the enemy HQ before 3:00 · Keep a bridge turret standing". */
export function objectiveLine(op: OpDef): string {
  const main = op.goals.filter(isAchieveGoal).map((g) => goalText(g));
  const limit = op.goals.find(
    (g): g is Extract<Goal, { type: "within" }> => g.type === "within",
  );
  const rest = op.goals
    .filter((g) => !isAchieveGoal(g) && g.type !== "within")
    .map((g) => goalText(g));
  const head = `${main.join(" and ")}${limit ? ` before ${fmtClock(limit.secs)}` : ""}`;
  return [head, ...rest].filter(Boolean).join(" · ");
}

/** Does a star condition hold right now? (achievements: done; conditions: unbroken) */
const holds = (e: GoalEval): boolean => e.state === "done" || e.state === "ok";

/** Star bitmask a win right now would earn. */
export function starsNow(w: World, op: OpDef, st: OpsState): number {
  let mask = 1;
  op.stars.forEach((g, i) => {
    if (holds(evalGoal(w, st, g))) mask |= 2 << i;
  });
  return mask;
}
