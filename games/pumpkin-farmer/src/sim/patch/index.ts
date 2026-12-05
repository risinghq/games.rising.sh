// The commercial patch and the bees [slice: patch] (design §4, §1, §5, §10; numbers in T.varieties, T.patch, T.events.cat).
//
// What the player should feel at each step (design §13), and what makes it so:
//   Planting   the ghost bar lands on the weekends: "I'm placing a bet on October." (ghost(): climatology + Hal's
//              forecast, whiskers +/-(3 + 0.06 DTM) days)
//              the bar firms up through summer: anticipation (whiskers shrink with the growth still to come)
//              a row goes prime on a Saturday morning: "I nailed it." (patch/ripe with weekend: true)
//              ledger: "38 went soft before W3": "Next year I'll plant later", never "that was unfair" (reportCards())
//   Watering   leaves droop, tap, the soil darkens: caretaking, a light rhythm that teaches the fog (M < 0.3 droops)
//   Bugs       a cluster appears (a hand pin), the hunt (hunt.js): a small panic, then triumph
//   Mildew Y2  white dust after a fog streak: "Marlene giveth and taketh", then a reason to grow Warty and Blue
//   Honey      jar pin, plink: cosy background income (jars for the stand shelf)
//   Barn       cut ripe fruit before it goes soft: prudence (barn fruit ages 0.35x)
//   The store  a picked-over row visibly empties, a restock fills it: pride in a full patch
//
// State. Render-facing fields first (architecture §3.2):
//   s.patch.rows[r] = { open, variety, plantedDay, progress, stage, stock: { green, prime, soft, rotten }, health,
//     bugs (infestation 0..1), mildew (0..1), shiny: { id, kind } | null, late ("won't make it"), plan: { variety, day } | null,
//     set (fruit set), beeFrac, by: { [variety]: { green, prime, soft } } (rows may hold restocked varieties),
//     fruit: [{ v, n, off, st: 'green'|'prime'|'soft', age, sa, tr }] (cohorts; age = prime days used, sa = soft days,
//     tr = trucked-in), ...internals }
//   stage: 'bramble' | 'tilled' | 'seeded' | 'sprouts' | 'vines' | 'flowers' | 'green' | 'ripe' | 'done'
//   s.patch.moisture (one meter for the whole patch), s.patch.wet (live once a row is planted this year),
//   s.patch.barn = { [variety]: n } (prime + soft, a summary of barnLots), s.patch.barnLots = [{ v, n, age, st, sa, tr }],
//   s.patch.hives, s.patch.honeyJars (collected, on the stand shelf for sale), s.patch.honeyReady (on the hives),
//   s.patch.fad (this year, Y2+) and s.patch.nextFad (forecast for next year, made when winter starts) =
//     { year, variety, confidence, held, viral, revealed }, s.patch.shinies = [{ id, row, v, kind, state, day, until }]
//     (state: field | found | sold | display | auction | grabbed | lost), s.patch.volunteer = { spot, day, shiny, state },
//   s.patch.report = { y, rows: [...], unmet: { [variety]: n } } (the winter ledger's row report cards: reportCards(s))
//
// Out-events: patch/planted {row, variety, scheduled}, patch/watered {auto}, patch/ripe {row, first, weekend},
//   patch/bugs {row} (new cluster), patch/hunt {row, n, hits, left}, patch/squish {row, left}, patch/bugsCleared {row, by?},
//   patch/sprayed {row, kind},
//   patch/mildew {row}, patch/cut {row, n}, patch/restock {row, n}, patch/honey {ready}, patch/honeyCollected {jars},
//   patch/shiny {id, row, kind, state}, patch/swarm {state}, patch/volunteer {state}, patch/cleared {row},
//   patch/trucked {n}, patch/focus {x, z, zoom} (glide request for toast-only intros), plus toast/sound/alert/coins.
//
// Cross-slice helpers (season.js calls these; all take the state first and never throw):
//   primeStock, fullness, take, rowsWithPrime, barnStock, barnTake, restockRow, cutToBarn, varietiesInPrime,
//   truckedShare, firstImpressionBad, varietyBonus, noteUnmet, honeyTake, fadMul, fadTolerance, shinyAt, shinyGrab,
//   displayVariety, yieldOf, projectDemand.
export { VARIETIES, yieldOf } from "./ctx.js";
export { PATCH_LINES } from "./lines.js";
export { displayVariety } from "./rows.js";
export { hurt } from "./growth.js";
export { barnCap, barnFree } from "./barn.js";
export {
  primeStock,
  fullness,
  displayCount,
  take,
  rowsWithPrime,
  barnStock,
  barnTake,
  restockRow,
  cutToBarn,
  refreshRows,
  varietiesInPrime,
  truckedShare,
  firstImpressionBad,
  varietyBonus,
  noteUnmet,
  honeyTake,
  fadMul,
  fadTolerance,
  shinyAt,
  shinyGrab,
} from "./stock.js";
export { bugSpot, startSwarm } from "./shinies.js";
export { projectRow, ghost, stateOn, projectDemand } from "./projection.js";
export { projectSeason } from "./forecast.js";
export type { TimelineCohort, Projection } from "./projection.js";
export { forecastBar } from "./forecast.js";
export { reportCards } from "./report.js";
export { unlockedVarieties, gransPlan } from "./planting.js";
export { cutAdvice } from "./barnGoal.js";
export { bestChip, nextSale, softCuts } from "./bots.js";
export {
  tableWindow,
  SPANS,
  targetDay,
  reachOf,
  dayForRipe,
  rowTargets,
  ghostTargets,
  dragSpan,
  spanText,
  tableDefault,
  lessonStep,
  gesturesFor,
} from "./table.js";
export { askGran, shelf } from "./crates.js";
export type { CrateCause, Crate } from "./crates.js";
export { honeyPinDue } from "./honeyLesson.js";
export { lastOctLine } from "./plan.js";
import { T } from "../tuning.js";
import { isWeekend } from "../calendar.js";
import { PLACES } from "../layout.js";
import { fill, own } from "../util.js";
import { canAfford } from "../economy.js";
import { isActive } from "../events.js";
import type { SimModule, State, Ctx, Action } from "../types.js";
import { ACTIONS, orderTrucked } from "./actions.js";
import { barnDay, barnSummary } from "./barn.js";
import { setBarnGoal } from "./barnGoal.js";
import { BEATS } from "./beats.js";
import { beaCuts, botCare, botPlan } from "./bots.js";
import {
  CAT,
  D,
  FJ,
  JUN1,
  P,
  SEP1,
  STALE_GOALS,
  SY,
  grows,
  live,
  rowCentre,
  specOf,
} from "./ctx.js";
import { EVENTS } from "./events.js";
import { makeFad, revealFad } from "./fads.js";
import { fogJobCard, fogJobDue } from "./fogJob.js";
import { ageRow, frozen, growRow, hurt } from "./growth.js";
import { honeyDay, syncHives } from "./hives.js";
import { honeyWeek } from "./honeyLesson.js";
import { freshB, isPlanned } from "./lessonState.js";
import { PATCH_LINES as LINES } from "./lines.js";
import { MOMENTS, sowing } from "./moments.js";
import { bugsDay, infectMildew, mildewDay } from "./pests.js";
import { planMorning } from "./plan.js";
import { plantNow } from "./planting.js";
import { newReport } from "./report.js";
import {
  freshRow,
  growing,
  ownsRow,
  planted,
  refresh,
  rowsOf,
} from "./rows.js";
import { shinyEnd } from "./shinies.js";
import { take } from "./stock.js";
import { moistureDay } from "./water.js";

// ------------------------------------------------------------ the module
export function initPatch(s: State) {
  s.patch = {
    rows: Array.from({ length: P.rows }, (_, r) => freshRow(ownsRow(s, r))),
    moisture: P.moisture.start,
    wet: false,
    watered: 0,
    firstPlant: null,
    barn: {},
    barnLots: [],
    hives: P.hives.start,
    freeHives: 0,
    honeyJars: 0,
    honeyReady: 0,
    honeyTotal: 0,
    fad: null,
    nextFad: null,
    shinies: [],
    volunteer: null,
    swarm: null,
    trucked: [],
    barnGoal: null,
    seq: 0,
    hist: {},
    report: newReport(s.clock.year),
    lastReport: null,
    shelfLast: null,
    sown: {},
    b: freshB(), // [B] the crates as of this morning, this year's sowings, the lessons
  };
}

// ------------------------------------------------------------ the morning, in stages
/** A row you own that is not yet open opens as a fresh one. */
function openOwnedRows(s: State) {
  rowsOf(s).forEach((row, r) => {
    if (!row.open && ownsRow(s, r)) Object.assign(row, freshRow(true));
  });
}

/** Scheduled plantings happen in the morning: [B] each one a sowing day (a moment), or in pea soup the June fog job's question. */
function plantScheduled(s: State, ctx: Ctx) {
  const d = s.clock.day;
  rowsOf(s).forEach((row, r) => {
    if (!row.plan || row.plan.day > d) return;
    if (fogJobDue(s, r)) {
      fogJobCard(s, ctx, r);
      return;
    }
    const v = row.plan.variety;
    const waited = row.plan.waited;
    row.plan = null;
    if (plantNow(s, ctx, r, v)) {
      if (waited && s.weather.f >= FJ.f) row.slow = FJ.slowDays;
      sowing(s, ctx, r);
    } else
      ctx.emit({
        type: "toast",
        text: fill(LINES.toast.cantAfford, { row: r + 1 }),
        cls: "bad",
        icon: "coin",
      });
  });
}

/** Trucked-in lots arrive at the barn door. */
function receiveTrucks(s: State, ctx: Ctx) {
  const pa = s.patch;
  const d = s.clock.day;
  for (const t of pa.trucked.filter((x) => x.day <= d)) {
    pa.barnLots.push({
      v: "classic",
      n: t.n,
      age: 2,
      st: "prime",
      sa: 0,
      tr: true,
    });
    pa.report.trucked.n += t.n;
    ctx.emit({ type: "patch/trucked", n: t.n });
    ctx.emit({
      type: "toast",
      text: fill(LINES.toast.trucked, { n: t.n }),
      cls: "event",
      icon: "barn",
    });
  }
  pa.trucked = pa.trucked.filter((x) => x.day > d);
}

/** The shiny window closes, the swarm that got away is gone, the volunteer ripens. */
function endWindows(s: State, ctx: Ctx) {
  const pa = s.patch;
  const d = s.clock.day;
  for (const sh of pa.shinies)
    if (sh.state === "field" && d > sh.until) {
      shinyEnd(s, sh.id, "lost");
      ctx.emit({
        type: "toast",
        text: fill(LINES.toast.shinyLost, { row: (sh.row ?? 0) + 1 }),
        cls: "warn",
      });
    }
  if (pa.swarm && !isActive(s, "swarm")) {
    pa.swarm = null;
    ctx.emit({ type: "toast", text: LINES.toast.swarmGone, cls: "" });
    ctx.emit({ type: "patch/swarm", state: "gone" });
  }
  if (pa.volunteer?.state === "growing" && d >= D(CAT.volunteer_vine.ripe)) {
    pa.volunteer.state = "ripe";
    ctx.emit({
      type: "toast",
      text: fill(LINES.toast.volunteerRipe, {
        spot: own(LINES.spots, pa.volunteer.spot) ?? "",
      }),
      cls: "event",
      icon: "pumpkin",
    });
  }
}

/** Year 3+: the fad news, once its day comes. */
function fadNews(s: State, ctx: Ctx) {
  const fad = s.patch.fad;
  if (
    s.clock.year >= 3 &&
    fad &&
    !fad.revealed &&
    s.clock.day >= D(T.species.fads.reveal) &&
    grows(s)
  )
    revealFad(s, ctx, false);
}

/** The planted row most prone to mildew, or -1. */
function mildewiestRow(s: State) {
  let at = -1;
  let worst = -1;
  for (const [i, row] of rowsOf(s).entries()) {
    const m =
      planted(row) && row.stage !== "done"
        ? specOf(row.variety)?.mildew
        : undefined;
    if (m !== undefined && m > worst) {
      worst = m;
      at = i;
    }
  }
  return at;
}

/** Year 2: mildew is forced by Jul 25 so the lesson always lands. */
function forceMildew(s: State, ctx: Ctx) {
  const due =
    s.clock.year === P.mildew.fromYear &&
    !s.unlocks.mildew &&
    grows(s) &&
    s.clock.day >= D(P.mildew.forceBy);
  if (!due) return;
  const r = mildewiestRow(s);
  const target = rowsOf(s)[r];
  if (target && !target.mildew) infectMildew(s, ctx, r, target);
}

/**
 * The barn lesson's goal waits ("with no new dialogue") for the first fruit
 * that would go soft before it sells, then follows it day by day (the count
 * grows as cohorts ripen); it lapses at the end of September (story.js).
 */
function tendBarnGoal(s: State, ctx: Ctx) {
  const pa = s.patch;
  const cutDay =
    grows(s) || (s.clock.phase === "october" && !isWeekend(s.clock.day));
  if (!cutDay) return;
  if (
    pa.barnGoal === "waiting" &&
    (!s.story.goal || STALE_GOALS.has(s.story.goal.id))
  )
    setBarnGoal(s, ctx);
  else if (
    pa.barnGoal === "set" &&
    s.story.goal?.id === "barn" &&
    !setBarnGoal(s, ctx, true)
  ) {
    ctx.goalLapse("barn", ["gran", LINES.gran.barnMissed]);
    pa.barnGoal = "done";
  }
}

/** A bug or mildew goal whose row cleared some other way (it ripened, the ladybugs came) lets go. */
function lapseClearedGoals(s: State, ctx: Ctx) {
  const g = s.story.goal;
  const tg = g?.target;
  const row =
    tg?.kind === "row" && typeof tg.id === "number" ? rowsOf(s)[tg.id] : null;
  if (g?.id === "bugs" && !row?.bugs) ctx.goalLapse("bugs");
  if (g?.id === "milk" && !row?.mildew) ctx.goalLapse("milk", false);
}

/** The forecast bar's past: what each row really was, day by day from Sep 1. */
function recordHistory(s: State) {
  const d = s.clock.day;
  if (d < SEP1) return;
  rowsOf(s).forEach((row, r) => {
    if (row.open)
      (s.patch.hist[r] ||= [])[d - SEP1] = [
        row.stock.green,
        row.stock.prime,
        row.stock.soft,
      ];
  });
}

function dayStart(s: State, ctx: Ctx) {
  if (!live(s)) return;
  syncHives(s);
  openOwnedRows(s);
  plantScheduled(s, ctx);
  if (grows(s)) planMorning(s, ctx);
  honeyWeek(s, ctx);
  receiveTrucks(s, ctx);
  barnSummary(s);
  endWindows(s, ctx);
  fadNews(s, ctx);
  forceMildew(s, ctx);
  tendBarnGoal(s, ctx);
  lapseClearedGoals(s, ctx);
  recordHistory(s);
}

export default {
  id: "patch",
  init(s) {
    initPatch(s);
    syncHives(s);
  },
  newYear(s: State) {
    const pa = s.patch;
    pa.lastReport = pa.report;
    pa.rows = pa.rows.map((_, r) => freshRow(ownsRow(s, r)));
    Object.assign(pa, {
      moisture: P.moisture.start,
      wet: false,
      firstPlant: null,
      volunteer: null,
      swarm: null,
      trucked: [],
      barnGoal: null,
      barnDay: null,
      hist: {},
      report: newReport(s.clock.year),
      barnLots: [],
      barn: {},
      honeyReady: 0,
      honeyTotal: 0,
      watered: 0,
      shelfLast: null,
      sown: {},
      b: freshB(),
    });
    pa.shinies = [];
    pa.fad =
      pa.nextFad?.year === s.clock.year ? pa.nextFad : makeFad(s, s.clock.year);
    pa.nextFad = null;
    syncHives(s);
  },
  moments: MOMENTS,
  phase(s, ctx, _from, to) {
    if (to === "october") {
      for (const [r, row] of rowsOf(s).entries())
        if (row.bugs > 0) {
          row.bugs = 0;
          ctx.emit({ type: "patch/bugsCleared", row: r });
        }
    }
    if (to === "winter") {
      for (const [r, row] of rowsOf(s).entries()) {
        const R = s.patch.report.rows[r];
        if (R) R.green = row.stock.green;
      }
      s.patch.nextFad = makeFad(s, s.clock.year + 1);
    }
  },
  dayStart,
  dayEnd(s: State, ctx) {
    if (!live(s)) return;
    beaCuts(s, ctx);
    const rows = rowsOf(s);
    rows.forEach((row, r) => {
      if (planted(row) && row.plantedDay <= s.clock.day) {
        const dry =
          !frozen(s) && s.patch.moisture < P.moisture.dry && growing(row);
        ageRow(s, row);
        growRow(s, ctx, r, row);
        if (dry) hurt(s, row, P.moisture.dryHealth, "dry");
        if (grows(s)) bugsDay(s, ctx, r, row);
        mildewDay(s, ctx, r, row);
      } else if (row.fruit.length) ageRow(s, row);
      refresh(s, row);
    });
    moistureDay(s, ctx);
    honeyDay(s, ctx);
    barnDay(s);
  },
  actions: ACTIONS,
  cards: {
    shiny(s, card, choice, ctx) {
      const sh = s.patch.shinies.find((x) => x.id === card.data.shiny);
      if (!sh) return undefined;
      const C = CAT.shiny;
      if (sh.row != null) {
        take(s, sh.row, sh.v, 1);
        const row = rowsOf(s)[sh.row];
        if (row) row.shiny = null;
      }
      if (choice === "sell") {
        const amt = Math.round((specOf(sh.v)?.price ?? 0) * C.sellMul);
        sh.state = "sold";
        ctx.money(amt, "shiny");
        ctx.emit({
          type: "toast",
          text: fill(LINES.toast.soldShiny, { amt: `$${amt}` }),
          cls: "good",
          icon: "coin",
        });
        ctx.emit({
          type: "coins",
          amount: amt,
          ...(sh.row != null ? rowCentre(sh.row) : PLACES.stand),
        });
        ctx.emit({ type: "sound", name: "ching", pitch: 1.2 });
      } else if (choice === "display") {
        sh.state = "display";
        ctx.emit({
          type: "toast",
          text: LINES.toast.displayShiny,
          cls: "good",
          icon: "sparkle",
        });
      } else {
        sh.state = "auction";
        sh.value = own(C.kinds, sh.kind);
        ctx.emit({
          type: "toast",
          text: LINES.toast.auctionShiny,
          cls: "good",
          icon: "scale",
        });
      }
      ctx.emit({
        type: "patch/shiny",
        id: sh.id,
        row: sh.row,
        kind: sh.kind,
        state: sh.state,
      });
      return undefined;
    },
    parking_lot_offer(s, _card, choice, ctx) {
      const m = /^lots(\d)$/.exec(choice || "");
      if (m) orderTrucked(s, ctx, Number(m[1]));
      return undefined;
    },
    // [B] the empty-row question (rulings R14): one tap sows it this morning; anything else leaves it resting
    emptyRow(s, card, choice, ctx) {
      const { row: r, variety: v } = card.data,
        row = rowsOf(s)[r],
        spec = specOf(v);
      if (
        choice !== "plant" ||
        !spec ||
        !row?.open ||
        isPlanned(row) ||
        !canAfford(s, spec.seed)
      )
        return undefined;
      if (plantNow(s, ctx, r, v)) sowing(s, ctx, r, true);
      return undefined;
    },
    // [B] the June fog job (rulings R8): sow into the cold (a slow start) or wait a day
    fogjob(s, card, choice, ctx) {
      const r = card.data.row,
        row = rowsOf(s)[r];
      if (!row?.plan) return undefined;
      if (choice === "wait") {
        row.plan = { ...row.plan, day: s.clock.day + 1, waited: true };
        return undefined;
      }
      const v = row.plan.variety;
      row.plan = null;
      if (plantNow(s, ctx, r, v)) {
        row.slow = FJ.slowDays;
        sowing(s, ctx, r, true);
      }
      return undefined;
    },
  },
  beats: BEATS,
  events: EVENTS,
  goals: { honey: (s) => s.patch.honeyReady >= 1 },
  bot(s, _ctx, P_) {
    if (!P_ || P_.name === "idle" || !live(s)) return undefined;
    if (
      s.clock.phase === "october" &&
      isWeekend(s.clock.day) &&
      s.clock.minute % 60
    )
      return undefined; // weekends: look in hourly
    const acts: Action[] = [];
    // (year 1 from the Table's day, May 20; later years from a week before the window, as before the Table)
    if (
      s.unlocks.patch &&
      grows(s) &&
      s.clock.day >= (s.clock.year > 1 ? JUN1 - 7 : D(SY.plant))
    )
      acts.push(...botPlan(s, P_));
    acts.push(...botCare(s, P_));
    return acts;
  },
  summary(s: State) {
    const R = s.patch.report.rows.flatMap((x) => (x ? [x] : []));
    const tot = (
      k: "set" | "sold" | "soldSoft" | "soft" | "rotten" | "clusters",
    ) => R.reduce((a, x) => a + x[k], 0);
    return {
      patchSet: tot("set"),
      patchSold: tot("sold") + tot("soldSoft"),
      patchSoft: tot("soft"),
      patchRotten: tot("rotten"),
      patchClusters: tot("clusters"),
      shinies: s.patch.shinies.filter((x) => x.year === s.clock.year).length,
      honey: s.patch.honeyTotal,
    };
  },
} satisfies SimModule;
