// The day: weekend start and end, weekday sales, the overnight restock.
import { T } from "../tuning.js";
import { dowName, OPEN } from "../calendar.js";
import { next } from "../rng.js";
import { clamp, round2, round3, fill } from "../util.js";
import { count, hired } from "../economy.js";
import * as patch from "../patch.js";
import * as giant from "../giant.js";
import type { State, Ctx } from "../types.js";
import { eveningCard, morningCard } from "./cards.js";
import { LEAVING } from "./cars.js";
import { finish, serve, tierMul } from "./checkout.js";
import {
  expectedFamilies,
  mod,
  newFamily,
  openWants,
  planDay,
} from "./crowd.js";
import { CAT, L, S, SPECIES, VT, moment, u01, vt } from "./ctx.js";
import { goatLeaves } from "./incidents.js";
import { FARMER_SPOTS } from "./paths.js";
import { syncParking } from "./parking.js";
import { freshDay } from "./state.js";
import { buy, settleWants } from "./visit.js";

// ------------------------------------------------------------ the day: weekend, weekday, overnight
export function weekendStart(s: State, ctx: Ctx) {
  const se = s.season,
    F = se.farmer;
  se.day = freshDay(s);
  Object.assign(se, {
    families: [],
    queue: [],
    cars: [],
    goat: null,
    runaway: null,
    whale: null,
    golden: false,
    puffs: [],
    closed: {},
    halUntil: -1,
    bea: 0,
    census: { on: 0, gawk: 0, possums: 0 },
  });
  Object.assign(se.gran, { t: 0, direct: false });
  Object.assign(se.dez, { t: 0, away: false });
  Object.assign(se.you, { buffer: 0, rush: 0, last: -99, auto: 0 });
  se.road = { q: 0, turned: se.road.turned, cars: [] };
  se.parking.main = 0;
  se.parking.beach = 0;
  se.wagons.total = S.wagons.y1 + S.wagons.add * count(s, "wagons");
  se.wagons.free = se.wagons.total;
  se.wagons.strays = [];
  Object.assign(F, {
    x: FARMER_SPOTS.stand.x,
    z: FARMER_SPOTS.stand.z,
    heading: Math.PI,
    at: "stand",
    tasks: [],
    path: [],
    pi: 0,
    busy: false,
    target: null,
    carry: null,
  });
  syncParking(s);
  planDay(s);
  if (s.clock.year >= S.tiers.fromYear) morningCard(s, ctx);
}
export function weekendEnd(s: State, ctx: Ctx) {
  const se = s.season,
    day = se.day,
    tot = se.totals;
  // closing time: whoever is still in the queue is rung up by Gran staying late; browsers check out what they hold
  for (const f of [...se.families]) {
    if (LEAVING.has(f.state) || f.state === "in") continue; // on their way home, or still on the way in: no harm done
    if (f.cart.length) serve(s, ctx, f, "gran");
    else {
      settleWants(s, ctx, f);
      finish(s, ctx, f);
    }
  }
  day.turned += se.road.cars.length;
  tot.turned += se.road.cars.length;
  se.families = [];
  se.queue = [];
  se.road.cars = [];
  se.road.q = 0;
  se.cars = [];
  tot.acts.push(day.acts);
  if (day.turned && day.turned >= 0.3 * (day.turned + day.arrived)) {
    tot.uturnDays++;
    ctx.story("traffic", 45, {});
    moment(s, 24, L.moments.traffic);
  }
  // buzz: b' = 0.6 b + 0.04 (5-star Photo Families) - 0.03 (1-2 star families) + a displayed shiny 0.1/day, Crier floor
  const B = S.buzzK,
    shiny = s.patch.shinies.some((x) => x.state === "display")
      ? CAT.shiny.displayBuzz
      : 0;
  let b =
    B.decay * (s.rep.buzz || 0) +
    B.photo5 * day.photo5 +
    B.low * day.low +
    shiny;
  b = Math.max(b, giant.crierEffects(s).buzzFloor);
  s.rep.buzz = round3(clamp(b, S.buzz[0], S.buzz[1]));
  tot.buzzPeak = Math.max(tot.buzzPeak, s.rep.buzz);
  if (se.goat) goatLeaves(s, ctx);
  eveningCard(s, ctx);
}
// Weekdays: Gran minds the stand. A trickle of families is served automatically (0.15 x Base x REP x WX), one toast.
export function weekdaySales(s: State, ctx: Ctx) {
  const d = s.clock.day,
    y = s.clock.year;
  const n = Math.floor(expectedFamilies(s, d) + u01(s.seed, y, d, "n"));
  let amt = 0;
  const tm = tierMul(s);
  for (let i = 0; i < n; i++) {
    const sp = SPECIES[Math.floor(u01(s.seed, y, d, i, "sp") * SPECIES.length)];
    if (!sp) continue;
    const f = newFamily(s, d, i, sp, OPEN, null);
    if (s.weather.f > T.weather.effects.cosyF) mod(f, "cosy", S.sat.cosy);
    mod(f, "variety", patch.varietyBonus(s));
    for (const w of openWants(f)) {
      const rs = patch.rowsWithPrime(s, w.v);
      const r0 = rs[0];
      if (r0 !== undefined) buy(s, ctx, f, r0, w, w.v);
    }
    settleWants(s, ctx, f);
    for (const c of f.cart)
      amt += round2(
        (c.tr ? VT.classic.price : vt(c.v).price) *
          (c.soft ? T.patch.aging.softPrice : 1) *
          tm,
      );
    if (
      f.cart.length &&
      next(f.rng) < T.patch.hives.honeyBuy &&
      patch.honeyTake(s, 1)
    )
      amt += S.honeyPrice;
    const stars = clamp(
      Math.round(clamp(f.sat, 0, 100) / S.stars.div),
      S.stars.min,
      S.stars.max,
    );
    s.rep.R = round3(
      clamp(s.rep.R + S.R.k * S.R.weekdayWeight * (stars - s.rep.R), 1, 5),
    );
  }
  amt = round2(amt);
  if (amt) ctx.money(amt, "weekday");
  const W = s.season.totals.weekday;
  W.families += n;
  W.amt = round2(W.amt + amt);
  s.season.totals.revenue = round2(s.season.totals.revenue + amt);
  const text = n
    ? fill(L.weekday, {
        day: dowName(d),
        fam: n === 1 ? "1 family" : `${n} families`,
        amt: `$${Math.round(amt)}`,
      })
    : fill(L.weekdayNone, { day: dowName(d) });
  ctx.emit({ type: "season/weekday", n, amt });
  ctx.emit({ type: "toast", text, cls: "", icon: "stand", key: "weekday" }); // one pill the week's days rewrite in place
}
// Overnight: 20 fruit (40 with Bea) from the barn into rows under 50% fullness, front rows first, matching variety.
export function overnightRestock(s: State, _ctx: Ctx) {
  let left = hired(s, "bea") ? S.overnight.bea : S.overnight.n;
  let moved = 0;
  s.patch.rows.forEach((row, r) => {
    if (
      left <= 0 ||
      !row.open ||
      patch.fullness(s, r) >= S.overnight.below ||
      !patch.barnStock(s)
    )
      return;
    const n = patch.restockRow(s, r, left);
    left -= n;
    moved += n;
  });
  return moved;
}
