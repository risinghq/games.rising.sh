import { TICK_RATE } from "../balance";
import type { Faction, FxEvent, World } from "../types";
import { buildingCenter, hqOf } from "../world";
import { opById } from "./campaign";
import {
  evalGoal,
  fmtClock,
  fmtNum,
  kindPlural,
  secsOf,
  starsNow,
} from "./goals";
import {
  isAchieveGoal,
  type Goal,
  type GoalEval,
  type OpDef,
  type OpResult,
  type OpsState,
} from "./types";

function winReason(w: World, op: OpDef, st: OpsState): string {
  const g = op.goals.find(isAchieveGoal);
  if (!g) return "Objective complete";
  switch (g.type) {
    case "survive":
      return `Held for ${fmtClock(g.secs)}`;
    case "waves":
      return `${g.count} waves survived`;
    case "deliver":
      return `${fmtNum(w.factions[st.player].stats.scrapHarvested)} scrap delivered`;
    case "destroy":
      return `${g.count} enemy ${kindPlural(g.kind, g.count)} destroyed`;
    default:
      return "Enemy HQ destroyed";
  }
}

function failReason(g: Goal): string {
  switch (g.type) {
    case "within":
      return "Out of time";
    case "protect":
      return g.tag
        ? `${g.label.replace(/^Keep (an? |the )?/i, "").replace(/ standing$/i, "")} lost`
        : "Lost what we had to protect";
    case "maxLosses":
      return "Too many losses";
    default:
      return "Objective failed";
  }
}

function centreOf(w: World, f: Faction): { x: number; y: number } {
  const hq = hqOf(w, f);
  return hq ? buildingCenter(hq) : { x: w.width / 2, y: w.height / 2 };
}

function finish(
  w: World,
  op: OpDef,
  st: OpsState,
  won: boolean,
  reason: string,
  at: { x: number; y: number },
  byGoal: boolean,
): void {
  st.result = {
    won,
    reason,
    stars: won ? starsNow(w, op, st) : 0,
    secs: Math.round(secsOf(w)),
    x: at.x,
    y: at.y,
    byGoal,
  };
  if (!w.winner) w.winner = won ? st.player : st.enemy;
}

/** This tick's `death` event matching `pred`, if any. */
function deathOf(
  w: World,
  pred: (ev: Extract<FxEvent, { type: "death" }>) => boolean,
): Extract<FxEvent, { type: "death" }> | undefined {
  for (const ev of w.fx) if (ev.type === "death" && pred(ev)) return ev;
  return undefined;
}

/**
 * Per-tick op bookkeeping (step() calls it after deaths are cleaned up):
 * tally kills and losses, and once a second check the goals — completing
 * or failing the op sets World.winner.
 */
export function tickOps(w: World): void {
  const st = w.ops;
  if (!st || st.result) return;
  const op = opById(st.id);
  if (!op) return;
  for (const ev of w.fx) {
    if (ev.type !== "death") continue;
    const kind = ev.unitKind ?? ev.buildingKind;
    if (!kind) continue;
    const book = ev.faction === st.player ? st.lost : st.killed;
    book[kind] = (book[kind] ?? 0) + 1;
    if (Object.values(st.tags).some((ids) => ids.includes(ev.id)))
      st.lastTagDeath = { x: ev.x, y: ev.y };
  }
  // an op is a base to hold: our HQ falling loses it, even with a Goliath still standing
  if (!w.winner && !hqOf(w, st.player)) {
    const fell = deathOf(
      w,
      (ev) => ev.buildingKind === "hq" && ev.faction === st.player,
    );
    finish(
      w,
      op,
      st,
      false,
      "Our HQ has fallen",
      fell ? { x: fell.x, y: fell.y } : centreOf(w, st.player),
      false,
    );
    return;
  }
  // an HQ (or an enemy's last Goliath, its HQ already gone) fell this tick: combat already named the winner
  if (w.winner) {
    const won = w.winner === st.player;
    const hq = won ? null : hqOf(w, st.player);
    const lastGoliath = won
      ? deathOf(w, (ev) => ev.unitKind === "goliath" && ev.faction === st.enemy)
      : undefined;
    const enemyHqFell = !!deathOf(
      w,
      (ev) => ev.buildingKind === "hq" && ev.faction === st.enemy,
    );
    if (lastGoliath && !enemyHqFell)
      finish(
        w,
        op,
        st,
        true,
        "Enemy Goliath destroyed",
        { x: lastGoliath.x, y: lastGoliath.y },
        false,
      );
    else
      finish(
        w,
        op,
        st,
        won,
        won ? "Enemy HQ destroyed" : "Our HQ has fallen",
        hq ? buildingCenter(hq) : centreOf(w, won ? st.enemy : st.player),
        false,
      );
    return;
  }
  if (w.tick % TICK_RATE !== 0) return;
  // star conditions broken so far (for the HUD's "star lost" notice)
  op.stars.forEach((g, i) => {
    if (!isAchieveGoal(g) && evalGoal(w, st, g).state === "failed")
      st.starsLost |= 2 << i;
  });
  const evals = op.goals.map((g) => ({ g, e: evalGoal(w, st, g) }));
  const failed = evals.find((x) => x.e.state === "failed");
  const achieve = evals.filter((x) => isAchieveGoal(x.g));
  if (achieve.length > 0 && achieve.every((x) => x.e.state === "done")) {
    finish(w, op, st, true, winReason(w, op, st), centreOf(w, st.player), true);
    return;
  }
  if (failed) {
    const g = failed.g;
    const at =
      g.type === "protect" && st.lastTagDeath
        ? st.lastTagDeath
        : g.type === "within" && hqOf(w, st.enemy)
          ? centreOf(w, st.enemy)
          : centreOf(w, st.player);
    finish(w, op, st, false, failReason(g), at, true);
  }
}

/** Everything the HUD shows about the running op. */
export interface OpStatus {
  op: OpDef;
  secs: number;
  goals: { goal: Goal; eval: GoalEval }[];
  stars: { goal: Goal; eval: GoalEval }[];
  /** Live star bitmask a win now would earn (bit 1 always set). */
  starsNow: number;
  starsLost: number;
  result: OpResult | null;
}

export function opStatus(w: World): OpStatus | null {
  const st = w.ops;
  const op = st ? opById(st.id) : null;
  if (!st || !op) return null;
  return {
    op,
    secs: secsOf(w),
    goals: op.goals.map((goal) => ({ goal, eval: evalGoal(w, st, goal) })),
    stars: op.stars.map((goal) => ({ goal, eval: evalGoal(w, st, goal) })),
    starsNow: starsNow(w, op, st),
    starsLost: st.starsLost,
    result: st.result,
  };
}
