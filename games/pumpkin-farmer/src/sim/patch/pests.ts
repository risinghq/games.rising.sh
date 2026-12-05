// Pests (design §4): bugs and mildew.
import { T } from "../tuning.js";
import { chance } from "../rng.js";
import { round3, hash32, fill } from "../util.js";
import { bugsShown, bugsAfter, playHunt } from "../hunt.js";
import { has, hired, canAfford } from "../economy.js";
import type { State, Ctx, Policy, Action } from "../types.js";
import type { PatchRow } from "../state.js";
import { D, P, specOf, u01 } from "./ctx.js";
import { hurt } from "./growth.js";
import { PATCH_LINES as LINES } from "./lines.js";
import { repOf } from "./report.js";
import { growing, planted, rowsOf } from "./rows.js";

// ------------------------------------------------------------ pests (§4)
export function bugsDay(s: State, ctx: Ctx, r: number, row: PatchRow) {
  const B = P.bugs,
    d = s.clock.day;
  if (!growing(row) || row.stock.green + (row.set ? 0 : 1) === 0) {
    row.bugs = 0;
    return;
  }
  if (row.bugs > 0) {
    row.bugs = round3(Math.min(1, row.bugs + B.grow));
    hurt(s, row, B.health * row.bugs, "bugs");
    if (hired(s, "ladybug") && row.bugs >= T.hires.ladybug.clears) {
      row.bugs = 0;
      ctx.say("ladybug", [fill(LINES.ladybug, { row: r + 1 })]);
      ctx.emit({ type: "patch/bugsCleared", row: r, by: "ladybug" });
    }
    return;
  }
  if (
    d < D(B.from) ||
    d - (row.plantedDay ?? d) < B.minAge ||
    d < row.sprayUntil
  )
    return;
  if (s.clock.year === 1 && !s.unlocks.bugs) return; // year 1: no bugs before Gran's Jul 20 lesson
  const f = s.weather.f,
    rows = rowsOf(s);
  let p = B.rate * (f < B.clearF ? B.clearMul : f > B.fogF ? B.fogMul : 1);
  for (const k of [r - 1, r + 1])
    if ((rows[k]?.bugs ?? 0) >= B.infested) p += B.neighbour;
  if (has(s, "compost")) p *= B.compost;
  if (!chance(ctx.rng("patch"), p)) return;
  // [A] the possum's joeys herd bugs off this row while she rests: no new cluster until shieldUntil (checked after the roll,
  // so the shield never moves the patch stream for the other rows)
  if (d < (row.shieldUntil || 0)) return;
  row.bugs = B.start;
  const R = repOf(s, row);
  if (R) R.clusters++;
  ctx.emit({ type: "patch/bugs", row: r });
  ctx.alert("bugs", {
    text: fill(LINES.toast.bugs, { row: r + 1 }),
    cls: "warn",
    row: r,
  });
}

// [E] the bots on a row with bugs. A policy with hands { skill, diligence } hunts: on a bug day it gets to the pin with
// probability diligence (keyed by row and day: a person doesn't always look at once) and plays the hunt itself (hunt.js
// playHunt, a thumb of that skill, seeded by row and day); with bugs left when the ring runs out it goes again, up to
// T.hands.bot.sessions a day. bugs: 'spray' sprays every cluster instead (a balance policy). A policy without hands
// squishes a share P_.squish of the clusters, as before.
export function botBugs(
  s: State,
  P_: Policy,
  r: number,
  row: PatchRow,
): Action[] {
  const y = s.clock.year,
    d = s.clock.day,
    H = P_.hands;
  if (P_.bugs === "spray")
    return canAfford(s, P.bugs.spray) ? [{ type: "patch/spray", row: r }] : [];
  if (!H) {
    if (
      u01(
        s.seed,
        y,
        r,
        row.plantedDay ?? -1,
        repOf(s, row)?.clusters || 0,
        "sq",
      ) >= (P_.squish ?? 1)
    )
      return [];
    return Array.from({ length: Math.ceil(row.bugs / P.bugs.squish) }, () => ({
      type: "patch/squish",
      row: r,
    }));
  }
  if (u01(s.seed, y, d, r, "hunt") >= H.diligence) return [];
  const acts: Action[] = [];
  for (let k = 0, b = row.bugs; k < T.hands.bot.sessions && b > 0; k++) {
    const { hits } = playHunt({
      n: bugsShown(b),
      skill: H.skill,
      seed: hash32(s.seed, y, d, r, k, "hunt"),
    });
    acts.push({ type: "patch/hunt", row: r, hits });
    b = bugsAfter(b, hits);
  }
  return acts;
}

export function mildewDay(s: State, ctx: Ctx, r: number, row: PatchRow) {
  const Mi = P.mildew,
    d = s.clock.day;
  if (!planted(row) || row.stage === "done") {
    row.mildew = 0;
    return;
  }
  if (row.mildew > 0) {
    if (d <= D(Mi.window[1]))
      row.mildew = round3(Math.min(1, row.mildew + Mi.grow));
    hurt(s, row, Mi.health, "mildew");
    if (hired(s, "ladybug")) {
      row.mildew = 0;
      ctx.emit({ type: "patch/sprayed", row: r, kind: "ladybug" });
    }
    return;
  }
  if (
    s.clock.year < Mi.fromYear ||
    d < D(Mi.window[0]) ||
    d > D(Mi.window[1]) ||
    d < row.milkUntil
  )
    return;
  const f = s.weather.f;
  let p =
    (Mi.base + Mi.fog2 * f * f) *
    (specOf(row.variety)?.mildew ?? 1) *
    (s.patch.moisture > P.moisture.wet ? P.moisture.wetMildew : 1);
  if (has(s, "compost")) p *= Mi.compost;
  if (!chance(ctx.rng("patch"), p)) return;
  infectMildew(s, ctx, r, row);
}
export function infectMildew(s: State, ctx: Ctx, r: number, row: PatchRow) {
  row.mildew = P.mildew.start;
  const R = repOf(s, row);
  if (R) R.mildew++;
  ctx.emit({ type: "patch/mildew", row: r });
  if (s.unlocks.mildew)
    ctx.emit({
      type: "toast",
      text: fill(LINES.toast.mildew, { row: r + 1 }),
      cls: "warn",
      icon: "alert",
    });
}
