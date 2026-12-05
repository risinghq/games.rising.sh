// Robot Love: keeping clear of the enemy's Goliaths.
import { GOLIATH, UNITS } from "../../balance";
import { goliathBase, rulesOf } from "../../rules";
import { type Command, type Faction, type Unit, type World } from "../../types";
import { dist } from "../../world";
import { inMap } from "../condor";
import { value } from "../commander/common";
import { threatValue } from "./measures";
import { type Plan } from "./memory";
import { setPhase } from "./phase";
import { type GoliathContext } from "./sites";
import { walkable } from "./measures";
import { GOLIATH_AI } from "./tuning";

/**
 * Under Robot Love (two enemy Goliaths within GOLIATH.love.range: a draw),
 * how our Goliaths should feel about theirs: "shy" — keep clear, the usual
 * case — or "court" when we're plainly losing (what we field and see of
 * ours is under GOLIATH_AI.loveLosing of what we see of theirs, and the base
 * is under attack or gone): a draw beats a defeat. Null without the mutator
 * or an enemy Goliath.
 */
export function loveMood(
  w: World,
  ctx: GoliathContext,
  ours: readonly Unit[],
): "shy" | "court" | null {
  if (!rulesOf(w).robotLove || !ctx.seen.some((e) => !!e.goliath)) return null;
  const mine = value(ctx.army) + ours.reduce((v, g) => v + threatValue(g), 0);
  const theirs = ctx.seen.reduce(
    (v, e) => v + (UNITS[e.kind].dps > 0 || e.goliath ? threatValue(e) : 0),
    0,
  );
  const losing =
    mine < GOLIATH_AI.loveLosing * theirs &&
    (ctx.threatened || (!ctx.hasHq && !goliathBase(w)));
  return losing ? "court" : "shy";
}

/**
 * One Goliath's pass under Robot Love; true when it took the Goliath's orders.
 * Shy: an enemy Goliath within GOLIATH_AI.loveGap sends ours the other way
 * (packing up first if it is dug in and the other is close). Courting: ours
 * walks to meet the nearest of theirs.
 */
export function loveStep(
  w: World,
  faction: Faction,
  g: Unit,
  plan: Plan,
  ctx: GoliathContext,
  mood: "shy" | "court",
  cmds: Command[],
): boolean {
  const gs = g.goliath!;
  if (gs.lift) return false;
  const foes = ctx.seen
    .filter((e) => !!e.goliath)
    .sort(
      (a, b) =>
        dist(a.x, a.y, g.x, g.y) - dist(b.x, b.y, g.x, g.y) || a.id - b.id,
    );
  const e = foes[0];
  if (!e) return false;
  const d = dist(e.x, e.y, g.x, g.y);
  /** Taking its orders: a lift it was getting (a Condor held for it) is off. */
  const leaveLift = () => {
    if (plan.phase !== "lift") return;
    plan.carriers = [];
    plan.launchHp = [];
    plan.lifting = false;
    plan.waypoint = null;
  };
  if (mood === "court") {
    leaveLift();
    if (gs.mode === "anchored" || gs.mode === "anchoring")
      cmds.push({ type: "packUp", faction, unitIds: [g.id] });
    else if (gs.mode === "walking" && walkable(w, g, e)) {
      const o = g.order;
      if (!(o.type === "move" && dist(o.x, o.y, e.x, e.y) < 2))
        cmds.push({ type: "move", faction, unitIds: [g.id], x: e.x, y: e.y });
    }
    plan.site = null;
    setPhase(w, plan, "guard");
    return true;
  }
  const gap = GOLIATH_AI.loveGap;
  if (
    d >
    gap + (gs.mode === "walking" ? 0 : GOLIATH.packTime * UNITS.goliath.speed)
  )
    return false;
  leaveLift();
  if (gs.mode === "anchored" || gs.mode === "anchoring") {
    cmds.push({ type: "packUp", faction, unitIds: [g.id] });
    plan.next = "guard";
    plan.site = null;
    setPhase(w, plan, "pack");
    return true;
  }
  if (gs.mode !== "walking") return true; // (packing up: away once it walks)
  // straight away from it, as far again as the gap (kept on the map)
  const k = (gap + 2) / Math.max(0.5, d);
  const to = inMap(w, { x: g.x + (g.x - e.x) * k, y: g.y + (g.y - e.y) * k });
  const o = g.order;
  if (
    !(o.type === "move" && dist(o.x, o.y, to.x, to.y) < 2) &&
    walkable(w, g, to)
  )
    cmds.push({ type: "move", faction, unitIds: [g.id], x: to.x, y: to.y });
  plan.site = null;
  setPhase(w, plan, "guard");
  return true;
}
