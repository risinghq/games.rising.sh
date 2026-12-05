// The UI's verbs; bots use the same ones.
import { T } from "../tuning.js";
import { label } from "../calendar.js";
import { makeRng } from "../rng.js";
import { clamp, round3, hash32, fill, own } from "../util.js";
import { bugsShown, bugsAfter, HUNT_LINES as HUNT } from "../hunt.js";
import { spend, canAfford } from "../economy.js";
import { LINES as STORY } from "../story.js";
import type { State, Ctx, ActionHandlers } from "../types.js";
import { barnCap, barnFree, barnSummary } from "./barn.js";
import { setBarnGoal } from "./barnGoal.js";
import { CAT, D, JUN1, OCT1, P, SY, fail, grows, live, specOf } from "./ctx.js";
import { frozen } from "./growth.js";
import { bState } from "./lessonState.js";
import { PATCH_LINES as LINES, vname } from "./lines.js";
import { sowing } from "./moments.js";
import { planned } from "./planned.js";
import { gransPlan, plantNow, unlocked } from "./planting.js";
import { freshRow, ownsRow, planted, plantedRows, rowsOf } from "./rows.js";
import { newShiny, shinyCard, shinyEnd } from "./shinies.js";
import { barnStock, cutToBarn, fullness, restockRow } from "./stock.js";
import { water, waterBill } from "./water.js";

// ------------------------------------------------------------ actions
const rowArg = (s: State, a: { row: number }) => {
  const row = rowsOf(s)[a.row];
  return row && row.open ? row : null;
};
export const ACTIONS = {
  // Plant (or schedule) a row: { row, variety, day?, early?, replant? }. Before Jun 1 Gran asks first (reason 'early'
  // with her line in `confirm`); after Jul 10 the row is flagged "won't make it".
  "patch/plant": (s, a, ctx) => {
    if (!s.unlocks.patch)
      return fail(`Gran plans October on ${label(D(SY.plant))}`);
    if (!grows(s)) return fail("planting is over for the year");
    const row = rowArg(s, a);
    if (!row) return fail("that row is still bramble");
    if (!unlocked(s, a.variety)) {
      const spec = specOf(a.variety);
      return fail(
        spec
          ? `${vname(a.variety)} seed arrives in year ${spec.unlock}`
          : "unknown variety",
      );
    }
    const spec = specOf(a.variety);
    if (!spec) return fail("unknown variety");
    const day = a.day == null ? s.clock.day : Math.round(a.day);
    if (day < s.clock.day || day >= OCT1)
      return fail("pick a day between today and September");
    if (day < JUN1 && !a.early)
      return fail("early", { confirm: STORY.gran.plantEarly, quiet: true });
    if (planted(row) && !a.replant)
      return fail("replant", { confirm: LINES.gran.replant, quiet: true });
    if (day > s.clock.day) {
      if (planted(row)) return fail("replant today, or not at all");
      row.plan = { variety: a.variety, day };
      ctx.emit({
        type: "patch/planted",
        row: a.row,
        variety: a.variety,
        scheduled: true,
        day,
      });
      if (!a.gran) planned(s, ctx, true);
      return { ok: true, scheduled: true };
    }
    if (!canAfford(s, spec.seed)) return fail("not enough cash for seed");
    plantNow(s, ctx, a.row, a.variety);
    sowing(s, ctx, a.row, true); // "Plant now": the sowing beat answers the tap at once
    if (!a.gran) planned(s, ctx, true);
    return { ok: true };
  },
  "patch/unplan": (s, a) => {
    const row = rowArg(s, a);
    if (!row?.plan) return fail("nothing planned there");
    row.plan = null;
    return { ok: true };
  },
  // Gran's waves for every row without a plan (the bots' year-1 plan; "Gran's usual" on the Table from year 2)
  "patch/gran": (s, _a, ctx) => {
    if (!s.unlocks.patch || !grows(s)) return fail("not now");
    const plan = gransPlan(s);
    if (!plan.length) return fail("every row already has a plan");
    for (const p of plan)
      ACTIONS["patch/plant"](
        s,
        { type: "patch/plant", ...p, early: true, gran: true },
        ctx,
      );
    ctx.say("gran", [LINES.gran.planned]);
    planned(s, ctx, true);
    return { ok: true, n: plan.length };
  },
  // Water All (the FAB): M += 0.5 for $2 x planted rows.
  "patch/water": (s, _a, ctx) => {
    if (!grows(s) || frozen(s)) return fail("nothing to water");
    if (!plantedRows(s)) return fail("nothing planted to water yet");
    if (!canAfford(s, waterBill(s)))
      return fail("not enough cash for the water bill");
    water(s, ctx);
    ctx.emit({ type: "sound", name: "plink", pitch: 0.9 });
    ctx.goalDone("patchWater");
    return { ok: true, M: s.patch.moisture };
  },
  // One squish tap: -0.35 infestation. The UI chains taps within 1.5 s into a combo (cosmetic).
  "patch/squish": (s, a, ctx) => {
    const row = rowArg(s, a);
    if (!row?.bugs) return fail("no bugs there");
    row.bugs = round3(Math.max(0, row.bugs - P.bugs.squish));
    if (row.bugs < 0.02) row.bugs = 0;
    ctx.emit({ type: "patch/squish", row: a.row, left: row.bugs });
    if (!row.bugs) {
      ctx.emit({ type: "patch/bugsCleared", row: a.row });
      if (s.story.goal?.target?.id === a.row) ctx.goalDone("bugs");
    }
    return { ok: true, left: row.bugs };
  },
  // [E] A bug hunt's result (plan §3.14): the close-up squished `hits` of the bugsShown(b) bugs (clamped to them). The rest
  // stay (bugsAfter: exactly that many show); all of them clears the row and its goal, and a row cleared by hand stays
  // clear for T.hands.grace days (the word gets round: finishing the job pays, and nobody hunts the same row every
  // morning). Gran's last word is a fresh line, picked with a keyed hash so a hunt never moves a stream.
  "patch/hunt": (s, a, ctx) => {
    const row = rowArg(s, a);
    if (!row?.bugs) return fail("no bugs there");
    const n = bugsShown(row.bugs),
      hits = clamp(Math.round(+a.hits) || 0, 0, n);
    row.bugs = bugsAfter(row.bugs, hits);
    const cleared = !row.bugs,
      kind = cleared ? "clear" : "ground";
    if (cleared)
      row.sprayUntil = Math.max(row.sprayUntil, s.clock.day + T.hands.grace); // (the row's bug-free days)
    const line = ctx.fresh(
      `hunt.${kind}`,
      HUNT[kind],
      makeRng(hash32(s.seed, s.clock.year, s.clock.day, a.row, "hunt", n)),
    );
    ctx.emit({
      type: "patch/hunt",
      row: a.row,
      n,
      hits,
      left: bugsShown(row.bugs),
    });
    if (cleared) {
      ctx.emit({ type: "patch/bugsCleared", row: a.row, by: "hunt" });
      if (s.story.goal?.target?.id === a.row) ctx.goalDone("bugs");
    }
    return { ok: true, n, hits, left: bugsShown(row.bugs), cleared, line };
  },
  // Bug spray: $15/row, clears now, blocks new clusters for 14 days, voids the row's bee bonus for the season.
  "patch/spray": (s, a, ctx) => {
    const row = rowArg(s, a);
    if (!row || !planted(row)) return fail("nothing growing there");
    if (!spend(s, ctx, P.bugs.spray, "sprays"))
      return fail("not enough cash for spray");
    row.bugs = 0;
    row.sprayUntil = s.clock.day + P.bugs.block;
    if (!row.set) row.sprayed = true;
    ctx.emit({ type: "patch/sprayed", row: a.row, kind: "bugs" });
    ctx.emit({ type: "patch/bugsCleared", row: a.row });
    if (s.story.goal?.target?.id === a.row) ctx.goalDone("bugs");
    return { ok: true };
  },
  // Milk spray (Y2+): $10/row, leaves 20% of the mildew (gone under 0.1), protects for 10 days. Bees don't mind.
  "patch/milk": (s, a, ctx) => {
    const row = rowArg(s, a);
    if (!row || !planted(row)) return fail("nothing growing there");
    if (s.clock.year < P.mildew.fromYear) return fail("no mildew in year 1");
    if (!spend(s, ctx, P.mildew.spray, "sprays"))
      return fail("not enough cash for milk");
    row.mildew = round3(row.mildew * (1 - P.mildew.cure));
    if (row.mildew < P.mildew.gone) row.mildew = 0;
    row.milkUntil = s.clock.day + P.mildew.protect;
    ctx.emit({ type: "patch/sprayed", row: a.row, kind: "milk" });
    if (!row.mildew && s.story.goal?.target?.id === a.row) ctx.goalDone("milk");
    return { ok: true, left: row.mildew };
  },
  // Cut ripe -> barn (from Sep 1), all of it or the oldest { n }. On weekend days season.js sends the farmer and calls
  // cutToBarn on arrival.
  "patch/cut": (s, a, ctx) => {
    if (!live(s) || s.clock.day < D(P.barn.cutFrom))
      return fail("nothing is ripe until September");
    const row = rowArg(s, a);
    if (!row?.stock.prime) return fail("nothing ripe in that row");
    if (!barnFree(s)) return fail(`the barn is full (${barnCap(s)})`);
    const n = cutToBarn(
      s,
      a.row,
      a.n != null && a.n > 0 ? Math.round(a.n) : Infinity,
    );
    ctx.emit({ type: "patch/cut", row: a.row, n });
    ctx.emit({
      type: "toast",
      text: fill(LINES.toast.cut, { n }),
      cls: "good",
      icon: "barn",
    });
    // the barn lesson completes on its own row; a cut elsewhere just re-aims it at what is still going soft
    const g = s.story.goal;
    if (g?.id === "barn" && g.target?.id !== a.row && setBarnGoal(s, ctx, true))
      return { ok: true, n };
    if (ctx.goalDone("barn") || g?.id !== "barn") s.patch.barnGoal = "done";
    return { ok: true, n };
  },
  // Restock a row from the barn (12, or { n }); without a row, the emptiest front row.
  "patch/restock": (s, a, ctx) => {
    if (!live(s) || s.clock.day < D(P.barn.cutFrom))
      return fail("nothing to restock yet");
    if (!barnStock(s)) return fail("the barn is empty");
    const r = a.row ?? emptiestRow(s);
    if (r == null || !rowsOf(s)[r]?.open) return fail("no row to restock");
    const n = restockRow(s, r, a.n ?? P.barn.restockN, { variety: a.variety });
    if (!n) return fail("that row is full");
    ctx.emit({ type: "patch/restock", row: r, n });
    ctx.emit({
      type: "toast",
      text: fill(LINES.toast.restock, { n, row: r + 1 }),
      cls: "good",
      icon: "pumpkin",
    });
    return { ok: true, n, row: r };
  },
  "patch/honey": (s, _a, ctx) => {
    const jars = Math.floor(s.patch.honeyReady);
    if (jars < 1) return fail("no honey ready yet");
    s.patch.honeyReady = round3(s.patch.honeyReady - jars);
    s.patch.honeyJars += jars;
    s.patch.honeyTotal += jars;
    bState(s).honeyLast = s.clock.day;
    ctx.emit({ type: "patch/honeyCollected", jars });
    ctx.emit({
      type: "toast",
      text: fill(LINES.toast.honey, { n: jars }),
      cls: "good",
      icon: "hives",
    });
    ctx.goalDone("honey");
    return { ok: true, jars };
  },
  "patch/shinyTap": (s, a, ctx) => {
    const sh = s.patch.shinies.find(
      (x) => x.id === a.id && x.state === "field",
    );
    if (!sh) return fail("it has gone");
    shinyEnd(s, sh.id, "found");
    shinyCard(s, ctx, sh);
    return { ok: true };
  },
  "patch/volunteer": (s, _a, ctx) => {
    const vv = s.patch.volunteer;
    if (!vv || vv.state !== "ripe") return fail("not ripe yet");
    vv.state = "harvested";
    ctx.emit({ type: "patch/volunteer", state: "harvested", spot: vv.spot });
    ctx.story("volunteerHarvest", 20, { spot: vv.spot, shiny: vv.shiny });
    if (vv.shiny) {
      const sh = newShiny(s, ctx, { row: null, v: "classic", state: "found" });
      shinyCard(s, ctx, sh);
      return { ok: true, shiny: true };
    }
    s.patch.barnLots.push({
      v: "classic",
      n: 1,
      age: 0,
      st: "prime",
      sa: 0,
      tr: false,
    });
    barnSummary(s);
    ctx.emit({
      type: "toast",
      text: fill(LINES.toast.volunteer, {
        spot: own(LINES.spots, vv.spot) ?? vv.spot,
      }),
      cls: "good",
      icon: "pumpkin",
    });
    return { ok: true };
  },
  // A bramble row bought in the shop opens at once (the UI dispatches this on 'bought'; newYear also syncs).
  "patch/clear": (s, a, ctx) => {
    const row = rowsOf(s)[a.row];
    if (!row || row.open || !ownsRow(s, a.row)) return fail("nothing to clear");
    Object.assign(row, freshRow(true));
    ctx.emit({ type: "patch/cleared", row: a.row });
    ctx.emit({
      type: "toast",
      text: fill(LINES.toast.cleared, { row: a.row + 1 }),
      cls: "good",
      icon: "patch",
    });
    return { ok: true };
  },
  // The barn menu from Y4: order trucked-in lots from the Parking Lot Patch (delivered next morning).
  "patch/order": (s, a, ctx) => {
    if (s.clock.year < P.trucked.menuFromYear)
      return fail(
        `the Parking Lot Patch opens in year ${P.trucked.menuFromYear}`,
      );
    if (!live(s) || s.clock.day < D(P.barn.cutFrom))
      return fail("they only deliver in the fall");
    const lots = clamp(
      Math.round(a.lots || 1),
      1,
      CAT.parking_lot_offer.maxLots,
    );
    return orderTrucked(s, ctx, lots)
      ? { ok: true, lots }
      : fail("not enough cash");
  },
} satisfies ActionHandlers;
export function orderTrucked(s: State, ctx: Ctx, lots: number) {
  const C = CAT.parking_lot_offer;
  if (!spend(s, ctx, C.price * lots, "trucked")) return false;
  s.patch.trucked.push({
    day: s.clock.day + P.trucked.deliverDays,
    n: C.lot * lots,
  });
  s.patch.report.trucked.lots += lots;
  ctx.story("trucked", 6, { lots });
  return true;
}
function emptiestRow(s: State) {
  let best = null,
    bf = Infinity;
  rowsOf(s).forEach((row, r) => {
    if (!row.open) return;
    const f = fullness(s, r) + r * 0.001;
    if (f < bf) {
      bf = f;
      best = r;
    }
  });
  return best;
}
