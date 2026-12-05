// The barn habit and the lesson that teaches it.
import { T } from "../tuning.js";
import { fill } from "../util.js";
import { LINES as STORY } from "../story.js";
import type { State, Ctx } from "../types.js";
import { barnFree } from "./barn.js";
import { nextSaleDay, softCuts } from "./bots.js";
import { D, P, grows, rowCentre, specOf } from "./ctx.js";
import { vname } from "./lines.js";
import { displayVariety, planted, rowsOf } from "./rows.js";

/**
 * The barn habit that pays (design §4, §13 "Prudence"): cut what would go soft before it can sell, big fruit first. A
 * barn spot holds an $8 Classic or a $2 Mini, and Minis keep 16 days in the field, so while a big row is still to ripen
 * a Mini row may only take half the room left. @returns {{ n: number, sale: number } | null} for row r: how many to cut
 * and the selling day they would miss (null: nothing in row r goes soft before it sells)
 */
export function cutAdvice(s: State, r: number) {
  const c = softCuts(s).find((x) => x.row === r);
  if (!c) return null;
  const row = rowsOf(s)[r],
    v = displayVariety(row),
    bigLater = rowsOf(s).some(
      (x) =>
        planted(x) &&
        specOf(x.variety)?.large &&
        x.stock.green > 0 &&
        x !== row,
    );
  const n =
    specOf(v)?.large || !bigLater
      ? c.n
      : Math.min(c.n, Math.floor(barnFree(s) / 2));
  return n > 0 ? { n, sale: nextSaleDay(s.clock.day) } : null;
}
// The barn lesson's target: the row whose softening fruit is worth the most per barn spot (then the most of it).
function barnPick(s: State) {
  let best: { k: number; n: number; r: number; v: string } | null = null;
  for (const [r, row] of rowsOf(s).entries()) {
    const a = row.open && cutAdvice(s, r),
      v = displayVariety(row);
    if (!a || !v) continue;
    const k = specOf(v)?.price ?? 0;
    if (!best || k > best.k || (k === best.k && a.n > best.n))
      best = { r, v, n: a.n, k };
  }
  return best;
}
export function setBarnGoal(s: State, ctx: Ctx, quiet = false) {
  const b = barnPick(s);
  if (!b) return false;
  const text = fill(STORY.goals.barn, {
    n: b.n,
    Variety: vname(b.v) + (b.n === 1 ? "" : "s"),
    row: b.r + 1,
  });
  if (quiet && s.story.goal?.text === text) return true;
  // worth doing until the end of September, or in October until the eve of the weekend it would miss
  const until = grows(s) ? D(P.barn.lessonUntil) : nextSaleDay(s.clock.day) - 1;
  ctx.goal(
    "barn",
    text,
    { kind: "row", id: b.r, ...rowCentre(b.r), zoom: T.ui.zoom.patch },
    { quiet, until },
  );
  s.patch.barnGoal = "set";
  return true;
}
