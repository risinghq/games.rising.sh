// Pumpkin season [slice: season] (design §7, §3 beats 17-23, §10 events; numbers in T.season, T.species, T.events.cat).
// October is where the slow year snaps into a loud, frantic, joyful scramble: cars come out of Marlene, families of
// ten species walk your rows and pick, and your farmer is the one resource you have to spend.
//
// What the player should feel at each step (design §13), and what makes it so:
//   Season opens   delight: the first families come out of the fog (cars on the west lane, kids hopping). At 1x they
//                  stroll (2-3.4 u/s by species), your farmer sprints at 6 and cars cruise at 8: an 80 s day (§2)
//   RING UP        a satisfying rhythm: one tap serves the front family at once, coins arc to the cash, and serving
//                  again within 12 ticks (2 s) builds Rush x2..x5 (+5% tip a level, rising "ching"). Gran rings up 1
//                  per 18 ticks (3 s) on her own, so tapping always helps and never feels mandatory.
//   Want bubble    a heroic little save: a [?] lasts 24 ticks (4 s), your farmer sprints (6 u/s), "Fetch from barn"
//                  meets the want (+15) or "Try ___" turns a -10 into +8 (70%, Regulars 85%).
//   Restock        pride in a full patch: load 12 at the barn, the wagon trundles to the emptiest front row, fruit pops
//                  in; full rows (>= 60%) are +5, thin ones (< 25%) -8, and families pick rows by stock x fullness.
//   Route 46       pressure, then relief: the meter fills (Q/12), Hal howls at 50% and 75%, cars U-turn (R -0.005
//                  each); the beach lot (+4), Gran on traffic (+3, patience x1.5, she stops ringing) or "Tell Hal
//                  we're full" (arrivals x0.5 for 60 ticks) open the valve. Worth it on heat-wave days, wasted in fog.
//   Lost joey      panic then joy: Biscuit barks toward one of 8 hideouts, you have 60 ticks (10 s); +25 for mom, +5 for all.
//   Evening card   exhale, closing time: served and turned away, $ by variety, stars, the day's best moment, stock,
//                  tomorrow's forecast.
//
// State. Render-facing fields first (architecture §3.2):
//   s.season.families[] = { id, species, type, state, x, z, heading, kids: [{ v, got }], want, bubble: { v, kind, t, held }
//     | null, wagon (0 none | 1 pulling one), joey (a joey is lost), carpool, park: 'lot'|'beach'|'shuttle'|'sea' (seals),
//     fort (0 no | 1 planned | 2 the kits are up the hay fort while mom queues | 3 back), ...internals }
//     state: 'car' (riding in their car: f.car its id) | 'in' | 'walk' | 'pick' | 'want' | 'gawk' | 'maze' | 'fort'
//       | 'toddler' | 'toQueue' | 'queue' | 'out' (out to the stand's verge by the pick-up, and along it to their car's
//       door) | 'curb' (waiting there) | 'whale'
//   s.season.queue = [family ids] (front first; QUEUE spots, then further west along the stand's front)
//   s.season.cars = [{ id, fam, k, r, s, v, slot, wait, t, q, bx, bz }]: every car on the road (sim/traffic.js), drawn
//     where the sim puts them; carSeq, fogSeq
//   s.season.farmer = { x, z, heading, target: { x, z } | null, busy, at: 'stand'|'barn'|'giant'|'lot'|'patch'|null,
//     tasks: [{ k, step, ... }] (k: go restock cut fetch try stray lever chase treat), carry: variety | 'wagon' | null }
//   s.season.parking = { used, cap, main, beach, beachOpen }, s.season.road = { q, turned, cars: [{ pat }] }
//   s.season.wagons = { total, free, strays: [{ id, x, z, lesson? }] }, s.season.gran = { t, direct }, s.season.dez = { t, away }
//   s.season.you = { buffer, rush, last, auto }, s.season.golden (golden hour on), s.season.puffs = [{ x, z, until }]
//   s.season.goat = { x, z, row, ate, shoo } | null, s.season.runaway = { x, z, v } | null, s.season.whale = { end } | null
//   s.season.tier ('bargain'|'fair'|'premium', Y2+), shuttleOn, radioW, halUntil, reviews: [{ stars, species, text, cause }]
//   s.season.day = this weekend day (planned families, sched, served, turned, walkoffs, revenue by variety, stars, best)
//   s.season.totals = this year's season (families, served, turned, walkoffs, weekday, revenue, byV, tips, honey, stars,
//     buzzPeak, goatAte, bind: { supply, checkout, wagons, parking, road }, acts: [per weekend day], conc: [histogram])
//   (The winter ledger reads totals: "Families: served, turned away on Route 46, walk-offs; stars start -> end; buzz peak".)
//   s.season.offstage = true switches the season off for this year (no crowd, weekday sales or overnight restock): for
//     balance harnesses that bring their own demand model (tests/balance/patch-standin.js).
//
// Out-events: season/arrive { id, species, park }, season/car { kind: 'park'|'queue'|'uturn'|'leave', lot },
//   season/served { id, by: 'you'|'gran'|'dez'|'relaxed', amount, rush, tips, n, x, z }, season/walkoff { id, x, z },
//   season/bubble { id, v, kind }, season/answer { id, ok, how, v }, season/review { stars, species, text },
//   season/howl { level }, season/puff { x, z }, season/goat { state, x, z }, season/joey { state, x, z, spot },
//   season/runaway { state, x, z }, season/lever { id, on }, season/task { k, state }, season/load { n },
import { T } from "../tuning.js";
import { clamp, round2, round3, fill } from "../util.js";
import { spend } from "../economy.js";
import * as patch from "../patch.js";
import type { SimModule, State, Ctx, Beat, DirectorEvent } from "../types.js";
// Cross-slice helpers: the rest of the sim and the UI import these through sim/season.ts.
export { weekendNow } from "./ctx.js";
export { FARMER_SPOTS } from "./paths.js";
export { families } from "./state.js";
export { expectedFamilies } from "./crowd.js";
export { parkingCap, roadMeter } from "./parking.js";
export { addFamily } from "./visit.js";
export { tierMul, queueReady } from "./checkout.js";
export { atStand } from "./ctx.js";
export { haulRow } from "./farmer.js";
export { panicNight } from "./cards.js";
export { seasonSummary } from "./summary.js";
import { ACTIONS } from "./actions.js";
import { BEATS } from "./beats.js";
import { botAct, botPlan } from "./bots.js";
import { panicNight } from "./cards.js";
import { EVENTS } from "./catalogue.js";
import { planDay } from "./crowd.js";
import {
  CAT,
  D,
  L,
  OCT1,
  S,
  isWeekend,
  vname,
  vt,
  weekendIndex,
  weekendNow,
} from "./ctx.js";
import {
  overnightRestock,
  weekdaySales,
  weekendEnd,
  weekendStart,
} from "./day.js";
import { freshSeason, freshTotals } from "./state.js";
import { seasonSummary } from "./summary.js";
import { TICK_PARTS } from "./tick.js";

// Every catalogue entry gets the same fields in the same order (absent ones undefined): the director and runBeats walk
// them every weekend minute, and one object shape keeps those loops fast.
export const EVENT_KEYS = [
  "id",
  "cls",
  "per",
  "urgent",
  "quiet",
  "cooldownDays",
  "cooldownTicks",
  "capYear",
  "capSeason",
  "when",
  "rate",
  "fire",
  "text",
  "tap",
];
export const BEAT_KEYS = [
  "id",
  "year",
  "years",
  "order",
  "gap",
  "urgent",
  "when",
  "run",
];
export const shaped =
  <T extends object>(keys: readonly string[]) =>
  (e: T): T =>
    Object.assign({}, Object.fromEntries(keys.map((k) => [k, undefined])), e);

// ------------------------------------------------------------ the module
export default {
  id: "season",
  init(s: State) {
    s.season = freshSeason(s);
  },
  // Reputation carries over between years (§7): R' = 3 + 0.75 (R - 3).
  newYear(s: State) {
    const R = S.R;
    s.rep.R = round3(R.carryMid + R.carry * (s.rep.R - R.carryMid));
    s.rep.buzz = 0;
    const tier = s.season.tier;
    s.season = freshSeason(s);
    s.season.tier = tier;
  },
  phase(s: State, ctx, _from, to) {
    if (to === "october") {
      s.season.totals = freshTotals(s);
      s.season.totals.rStart = round3(s.rep.R);
    }
    if (to === "halloween") panicNight(s, ctx);
    if (to === "weighoff") {
      s.season.families = [];
      s.season.queue = [];
      s.season.road.cars = [];
      s.season.road.q = 0;
    }
  },
  dayStart(s: State, ctx: Ctx) {
    if (s.clock.phase !== "october" || s.season.offstage) return;
    const d = s.clock.day,
      dec = s.season.decorator;
    if (isWeekend(d)) weekendStart(s, ctx);
    else if (d <= D(S.weekdayLast)) weekdaySales(s, ctx);
    // Oct 1, year 1: the Mayor's "the field is the store" reminder. Not a new system, so it's chatter: it never holds
    // the clock or waits for the intro gap.
    if (s.clock.year === 1 && d === OCT1) ctx.say("mayor", L.open);
    // Hotel Marlene's order: delivered from the barn the first weekday morning there are 40 ready, by Oct 9
    if (dec?.state === "open" && !isWeekend(d)) {
      if (patch.barnStock(s, dec.v) >= dec.n) {
        patch.barnTake(s, dec.v, dec.n);
        const amt = round2(dec.n * vt(dec.v).price * dec.mul);
        ctx.money(amt, "pumpkins");
        dec.state = "done";
        ctx.emit({
          type: "toast",
          text: fill(L.decoratorDone, {
            Variety: vname(dec.v),
            amt: `$${Math.round(amt)}`,
          }),
          cls: "good",
          icon: "coin",
        });
        ctx.story("decorator", 26, { n: dec.n });
      } else if (d >= D(dec.due)) {
        dec.state = "failed";
        s.rep.R = round3(clamp(s.rep.R + CAT.decorator_order.failR, 1, 5));
        ctx.emit({
          type: "toast",
          text: L.decoratorFail,
          cls: "bad",
          icon: "stand",
        });
      }
    }
  },
  tick(s: State, ctx) {
    if (!weekendNow(s) || s.season.offstage) return;
    for (const part of TICK_PARTS) part(s, ctx);
  },
  dayEnd(s: State, ctx) {
    if (s.clock.phase !== "october" || s.season.offstage) return;
    if (isWeekend(s.clock.day)) weekendEnd(s, ctx);
    // Gran's overnight restock readies the store for a selling day (Friday and Saturday nights). On other nights the
    // barn keeps its fruit: it ages at 0.35x in there, and moving it back out would only undo a cut.
    if (isWeekend(s.clock.day + 1)) overnightRestock(s, ctx);
  },
  actions: ACTIONS,
  cards: {
    morning(s, _card, _choice, ctx) {
      const se = s.season,
        d = s.clock.day,
        wi = weekendIndex(d);
      if (se.radioPlan && se.radioW !== wi) {
        if (spend(s, ctx, T.shop.radio.price, "marketing")) {
          se.radioW = wi;
          ctx.emit({
            type: "toast",
            text: L.radio,
            cls: "good",
            icon: "radio",
          });
        }
      }
      se.shuttleOn =
        !!se.shuttlePlan && spend(s, ctx, T.shop.shuttle.price, "marketing");
      if (se.shuttleOn)
        ctx.emit({ type: "toast", text: L.shuttle, cls: "good", icon: "lot" });
      // the radio brings more families today: re-plan the crowd with the weekend's marketing in place
      planDay(s);
      return undefined;
    },
    evening() {
      return undefined;
    },
    panic() {
      return undefined;
    },
    decorator(s, card, choice) {
      if (choice !== "yes") return undefined;
      s.season.decorator = {
        v: card.data.variety,
        n: CAT.decorator_order.n,
        due: CAT.decorator_order.due,
        mul: CAT.decorator_order.mul,
        state: "open",
      };
      return undefined;
    },
  },
  beats: BEATS.map(shaped<Beat>(BEAT_KEYS)),
  events: EVENTS.map(shaped<DirectorEvent>(EVENT_KEYS)),
  // a lesson's goal lets go when its moment has passed (story.js): no [?] left to answer
  goals: {
    wants: (s) =>
      !weekendNow(s) ||
      s.season.families.some((f) => f.bubble?.kind === "want"),
  },
  bot(s: State, _ctx, P) {
    if (s.clock.phase !== "october") return null;
    if (!weekendNow(s)) return botPlan(s, P);
    return botAct(s, P);
  },
  summary: (s) => seasonSummary(s),
} satisfies SimModule;
