// The event catalogue (design §10): every director event, its rate, condition and effect.
import { T } from "../tuning.js";
import { nextWeekendDay, OPEN, CLOSE, GATE_CLOSE } from "../calendar.js";
import { PLACES, HIDEOUTS, aisleZ } from "../layout.js";
import { next } from "../rng.js";
import { clamp, round3, fill, own } from "../util.js";
import { hired } from "../economy.js";
import { activate, isActive, getActive, fireNow } from "../events.js";
import { LINES } from "../story.js";
import * as patch from "../patch.js";
import * as giant from "../giant.js";
import type { State, Ctx, DirectorEvent } from "../types.js";
import { LEAVING, browsing } from "./cars.js";
import {
  CAT,
  D,
  L,
  S,
  SP,
  TPS,
  VT,
  moment,
  pinsOk,
  r3,
  sec,
  u01,
  vname,
  weekendIndex,
  weekendNow,
} from "./ctx.js";
import { HIDE, goldenFor, startle } from "./incidents.js";
import { near, pickX, walkTo } from "./paths.js";
import { famById } from "./state.js";
import { nextRow } from "./visit.js";

// ------------------------------------------------------------ the catalogue (design §10)
// Surprises keep their real-time pace (design §10 counts notables a minute at 1x): the catalogue's chances are per
// 60-second selling day, and a day now runs (CLOSE - OPEN) / TPS seconds, so they are scaled by PACE (80 / 60).
const PACE = (CLOSE - OPEN) / TPS / 60;
const RATES = new Map();
const tickRate = (perDay: number, ticks = GATE_CLOSE - OPEN) => {
  const k = perDay * 1e4 + ticks;
  let p = RATES.get(k);
  if (p === undefined)
    RATES.set(k, (p = 1 - Math.pow(1 - Math.min(1, perDay * PACE), 1 / ticks)));
  return p;
};
export const onSite = (s: State) =>
  s.season.families.filter((f) => !LEAVING.has(f.state));
const someRowPrime = (s: State) =>
  s.patch.rows.some((row) => row.stock.prime > 0);
export const EVENTS: DirectorEvent[] = [
  {
    // goat (notable): Pamela from next door eats 1 pumpkin per 15 ticks from the nearest row until shooed (3 taps)
    id: "goat",
    cls: "notable",
    per: "tick",
    cooldownDays: CAT.goat.cooldown,
    capSeason: CAT.goat.capSeason,
    when: (s: State) =>
      weekendNow(s) &&
      weekendIndex(s.clock.day) + 1 >= CAT.goat.fromWeekend &&
      s.clock.minute >= CAT.goat.after &&
      s.clock.minute < GATE_CLOSE &&
      !s.season.goat &&
      pinsOk(s) &&
      someRowPrime(s),
    rate: () => tickRate(CAT.goat.rate, GATE_CLOSE - CAT.goat.after),
    fire(s: State, ctx: Ctx) {
      const rows = s.patch.rows
        .map((_row, r) => r)
        .filter((r) => patch.primeStock(s, r) > 0);
      const row = rows.at(-1) ?? 0;
      s.season.goat = { x: 6.2, z: aisleZ(row), row, ate: 0, shoo: 0, t: 0 };
      activate(s, {
        id: "goat",
        until: s.clock.day,
        x: 6.2,
        z: aisleZ(row),
        data: null,
      });
      ctx.emit({ type: "season/goat", state: "in", x: 6.2, z: aisleZ(row) });
      ctx.emit({ type: "sound", name: "bark" });
      const sk = onSite(s).find((f) => f.species === "skunk");
      if (sk) startle(s, ctx, sk.x, sk.z);
    },
  },
  {
    // skunk startle (chain): a green puff; families avoid radius 4 for 30 ticks. A restock window.
    id: "skunk_startle",
    cls: "chain",
    per: "tick",
    cooldownTicks: CAT.skunk_startle.cooldownTicks,
    when: () => false,
    rate: () => 0,
    fire(s, ctx, data) {
      const C = CAT.skunk_startle,
        x = data?.x ?? 0,
        z = data?.z ?? 0;
      s.season.puffs.push({
        x: r3(x),
        z: r3(z),
        until: s.clock.minute + C.ticks,
      });
      for (const f of s.season.families) {
        if (
          !near(f, x, z, C.radius) ||
          !["walk", "pick"].includes(f.state) ||
          f.go === "exit"
        )
          continue;
        f.state = "walk";
        f.rows = f.rows.filter((r) => r !== f.row);
        nextRow(s, ctx, f);
      }
      ctx.emit({ type: "season/puff", x, z });
    },
  },
  {
    // lost joey (notable): 10% per possum family; a joey hides at 1 of 8 spots; Biscuit barks toward it after 3 s
    id: "lost_joey",
    cls: "notable",
    per: "tick",
    cooldownDays: CAT.lost_joey.cooldown,
    capYear: CAT.lost_joey.cap,
    when: (s: State) =>
      weekendNow(s) &&
      s.season.census.possums > 0 &&
      pinsOk(s) &&
      !isActive(s, "lost_joey") &&
      s.clock.minute < S.closing,
    rate: (s: State) =>
      1 -
      Math.pow(1 - CAT.lost_joey.rate, (s.season.census.possums / 90) * PACE),
    fire(s, ctx, data) {
      const C = CAT.lost_joey;
      const f = data?.fam
        ? famById(s, data.fam)
        : s.season.families.find((x) => x.species === "possum" && browsing(x));
      if (!f) return;
      const spot =
          data.spot ||
          HIDE[Math.floor(next(ctx.rng("events")) * HIDE.length)] ||
          "hayfort",
        p = own(HIDEOUTS, spot);
      if (!p) return;
      f.joey = true;
      activate(s, {
        id: "lost_joey",
        until: s.clock.day,
        x: p.x,
        z: p.z,
        data: {
          fam: f.id,
          spot,
          end: s.clock.minute + (data?.ticks || C.findTicks),
          bark: s.clock.minute + sec(C.barkSeconds),
        },
      });
      ctx.emit({
        type: "season/joey",
        state: "lost",
        x: p.x,
        z: p.z,
        spot,
        fam: f.id,
      });
    },
  },
  {
    // golden hour (notable, weather-driven): weekend 15:00-16:30 when Marlene is thin (50%) or a heat wave (always)
    id: "golden_hour",
    cls: "notable",
    per: "tick",
    urgent: true,
    cooldownDays: 1,
    when: (s: State) =>
      weekendNow(s) &&
      s.season.day.golden &&
      !s.season.golden &&
      s.clock.minute >= CAT.golden_hour.from &&
      s.clock.minute < CAT.golden_hour.to,
    rate: () => 1,
    fire(s: State, ctx: Ctx) {
      s.season.golden = true;
      activate(s, { id: "golden_hour", until: s.clock.day, data: null });
      for (const f of onSite(s)) goldenFor(f);
      moment(s, 15, L.moments.golden);
      const C = CAT.proposal;
      if (
        s.clock.year >= C.fromYear &&
        s.rep.R >= C.R &&
        next(ctx.rng("events")) < C.chance
      )
        fireNow(s, ctx, "proposal");
    },
  },
  {
    // viral (chain): next selling day +35% arrivals, buzz +0.35, one per weekend
    id: "viral",
    cls: "chain",
    per: "day",
    when: () => false,
    rate: () => 0,
    fire(s: State, ctx: Ctx) {
      const C = CAT.viral;
      s.season.viralW = weekendIndex(s.clock.day);
      s.season.next.viral = nextWeekendDay(s.clock.day);
      s.rep.buzz = round3(
        clamp((s.rep.buzz || 0) + C.buzz, S.buzz[0], S.buzz[1]),
      );
      const K = 20 + Math.floor(next(ctx.rng("events")) * 60);
      ctx.story("viral", 55, { K: `${K},000` });
      moment(s, 55, L.moments.viral);
      ctx.emit({
        type: "toast",
        text: `Hal: ${LINES.hal.viral}`,
        cls: "event",
        icon: "radio",
      });
    },
    text: () => LINES.events.viral,
  },
  {
    // pea soup (notable, weather): arrivals x0.65 (in N_day), families linger +20%, cosy +3
    id: "pea_soup",
    cls: "notable",
    per: "day",
    urgent: true,
    when: (s: State) => weekendNow(s) && s.weather.f > CAT.pea_soup.f,
    rate: () => 1,
    fire() {},
  },
  {
    // Big Tom's pumpkin cannon backfires (notable): skunks startle; next selling day +15%
    id: "big_tom_backfire",
    cls: "notable",
    per: "tick",
    cooldownDays: CAT.big_tom_backfire.cooldown,
    when: (s: State) => weekendNow(s) && s.clock.minute < GATE_CLOSE,
    rate: () => tickRate(CAT.big_tom_backfire.rate),
    fire(s: State, ctx: Ctx) {
      s.season.next.backfire = nextWeekendDay(s.clock.day);
      ctx.emit({ type: "sound", name: "thunk" });
      const sk = onSite(s).find((f) => f.species === "skunk");
      if (sk) startle(s, ctx, sk.x, sk.z);
    },
  },
  {
    // runaway pumpkin (minor): rolls down the lane toward the beach; tap within 5 s and Biscuit fetches it ($8)
    id: "runaway_pumpkin",
    cls: "minor",
    per: "tick",
    cooldownDays: CAT.runaway_pumpkin.cooldown,
    when: (s: State) =>
      weekendNow(s) &&
      pinsOk(s) &&
      !s.season.runaway &&
      s.clock.minute < S.closing &&
      patch.primeStock(s, 0) > 0,
    rate: () => 1 - Math.pow(1 - CAT.runaway_pumpkin.perHour, PACE / 60),
    fire(s: State, ctx: Ctx) {
      const C = CAT.runaway_pumpkin,
        v = patch.displayVariety(s.patch.rows[0]) || "classic";
      if (!patch.take(s, 0, null, 1)) return;
      s.season.runaway = {
        x: C.roll[0],
        z: -3.9,
        v,
        end: s.clock.minute + sec(C.tapSeconds),
      };
      activate(s, {
        id: "runaway_pumpkin",
        until: s.clock.day,
        x: C.roll[0],
        z: -3.9,
        data: null,
      });
      ctx.emit({
        type: "season/runaway",
        state: "roll",
        x: C.roll[0],
        z: -3.9,
      });
      const sk = onSite(s).find(
        (f) =>
          f.species === "skunk" &&
          near(f, C.roll[0], -3.9, CAT.skunk_startle.radius),
      );
      if (sk) startle(s, ctx, sk.x, sk.z); // a dropped pumpkin near a skunk family
    },
    tap(s: State, ctx: Ctx) {
      const rp = s.season.runaway;
      if (!rp) return;
      s.season.runaway = null;
      ctx.money(CAT.runaway_pumpkin.price, "pumpkins");
      s.season.day.rev += CAT.runaway_pumpkin.price;
      ctx.emit({ type: "season/runaway", state: "saved", x: rp.x, z: rp.z });
      ctx.emit({ type: "cast", who: "biscuit", act: "hop" });
      ctx.emit({
        type: "coins",
        amount: CAT.runaway_pumpkin.price,
        x: rp.x,
        z: rp.z,
      });
      ctx.emit({
        type: "toast",
        text: L.runawaySaved,
        cls: "good",
        icon: "coin",
      });
    },
  },
  {
    // toddler at the giant (notable, Y3+): pose with them (20 ticks) for +20 and buzz; ignore them, -5
    id: "toddler_giant",
    cls: "notable",
    per: "tick",
    cooldownDays: CAT.toddler_giant.cooldown,
    when: (s: State) =>
      weekendNow(s) &&
      s.clock.year >= CAT.toddler_giant.fromYear &&
      !isActive(s, "toddler_giant") &&
      s.season.census.gawk > 0 &&
      giant.hasFruit(s.giant) &&
      giant.publishedEstimate(s, s.giant) >= CAT.toddler_giant.est,
    rate: () => tickRate(CAT.toddler_giant.rate, CAT.toddler_giant.gawkTicks),
    fire(s) {
      const f = onSite(s).find((x) => x.state === "gawk");
      if (!f) return;
      f.state = "toddler";
      activate(s, {
        id: "toddler_giant",
        until: s.clock.day,
        x: PLACES.giantView.x,
        z: PLACES.giantView.z,
        data: {
          fam: f.id,
          end: s.clock.minute + CAT.toddler_giant.window,
          posing: false,
        },
      });
    },
    text: () => LINES.events.toddler_giant.join(" "),
  },
  {
    // possum carpool (minor): one mom carrying four joeys; the other mom plays dead in a wagon
    id: "possum_carpool",
    cls: "minor",
    per: "day",
    when: () => false,
    rate: () => 0,
    fire(s, _ctx, data) {
      const f = famById(s, data.id);
      if (f) f.carpool = true;
    },
    text: () => L.carpool,
  },
  {
    // proposal (story, Y2+): a fox couple in the patch at golden hour; give them the row: R +0.1, a Crier brief
    id: "proposal",
    cls: "story",
    per: "day",
    capYear: 1,
    when: () => false,
    rate: () => 0,
    fire(s) {
      let row = 0,
        best = -1;
      s.patch.rows.forEach((x, r) => {
        if (x.open && patch.fullness(s, r) > best) {
          best = patch.fullness(s, r);
          row = r;
        }
      });
      activate(s, {
        id: "proposal",
        until: s.clock.day,
        x: pickX(1),
        z: aisleZ(row),
        data: { row, end: s.clock.minute + CAT.proposal.window },
      });
    },
    text: (s: State) =>
      fill(L.proposal, { row: (getActive(s, "proposal")?.data?.row ?? 0) + 1 }),
  },
  {
    // Dez wanders off to the hay fort (minor): register lane 2 stops until you fetch him
    id: "dez_wanders",
    cls: "minor",
    per: "tick",
    cooldownDays: 1,
    when: (s: State) =>
      weekendNow(s) &&
      hired(s, "dez") &&
      !s.season.dez.away &&
      s.clock.minute >= CAT.dez_wanders.from &&
      s.clock.minute < CAT.dez_wanders.to,
    rate: () =>
      tickRate(CAT.dez_wanders.rate, CAT.dez_wanders.to - CAT.dez_wanders.from),
    fire(s: State) {
      s.season.dez.away = true;
      activate(s, {
        id: "dez_wanders",
        until: s.clock.day,
        x: PLACES.hayfort.x,
        z: PLACES.hayfort.z,
        data: null,
      });
    },
  },
  {
    // the Old-Timer (minor): one review a weekend in the ticker, from year 2 (when Old-Timers start coming, design §3)
    id: "old_timer",
    cls: "minor",
    per: "tick",
    when: (s: State) =>
      weekendNow(s) &&
      s.clock.year >= SP.types.oldTimer.fromYear &&
      s.season.census.on > 0 &&
      s.season.oldTimerW !== weekendIndex(s.clock.day) &&
      s.clock.minute > 600,
    rate: () => 1 / 500,
    fire(s: State, ctx: Ctx) {
      s.season.oldTimerW = weekendIndex(s.clock.day);
      const rec = (s.giant?.history || []).some(
        (h) => (h.result?.W || 0) >= T.rivals.record.W,
      );
      const text = rec
        ? L.oldTimerRecord
        : (L.oldTimer[(s.clock.day + s.clock.year) % L.oldTimer.length] ?? "");
      const rv = {
        stars: 3,
        species: s.clock.day % 2 ? "owl" : "beaver",
        text,
        cause: "oldTimer",
        d: s.clock.day,
        m: s.clock.minute,
      };
      s.season.reviews.unshift(rv);
      if (s.season.reviews.length > S.review.keep)
        s.season.reviews.length = S.review.keep;
      ctx.emit({ type: "season/review", ...rv });
    },
    quiet: true,
  },
  {
    // a whale off the bluff on a weekend (notable): half the crowd walks to the beach for 40 ticks; checkout freezes;
    // everyone +8 on return. A quiet restock window.
    id: "whale_weekend",
    cls: "notable",
    per: "tick",
    capSeason: CAT.whale.capSeason,
    when: (s: State) =>
      weekendNow(s) &&
      s.season.census.on >= 4 &&
      s.weather.f < CAT.whale.f &&
      !s.season.whale &&
      s.clock.minute < S.closing - CAT.whale.crowdTicks,
    rate: () => tickRate(CAT.whale.weekendRate),
    fire(s: State, ctx: Ctx) {
      const C = CAT.whale;
      s.season.whale = { end: s.clock.minute + C.crowdTicks };
      activate(s, {
        id: "whale_weekend",
        until: s.clock.day,
        x: PLACES.whale.x,
        z: PLACES.whale.z,
        data: null,
      });
      for (const f of onSite(s)) {
        if (
          f.state === "queue" ||
          f.state === "toQueue" ||
          f.state === "in" ||
          next(ctx.rng("events")) >= C.crowdShare
        )
          continue;
        f.resume = { state: f.state, go: f.go, t: f.t };
        f.state = "whale";
        walkTo(f, 9.3, 3.6 + (f.id % 7) * 0.75); // down on the sand past the beach lot
      }
      ctx.emit({ type: "toast", text: L.whaleGo, cls: "event", icon: "whale" });
      ctx.emit({ type: "sound", name: "foghorn" });
      ctx.story("whale", 30, {});
      moment(s, 30, L.moments.whale);
    },
    text: () => LINES.events.whale,
  },
  {
    // Hotel Marlene's decorator order (notable, Y3+, Sep 5, 50%/yr): 40 by Friday Oct 9 at x1.3; a miss costs R -0.1
    id: "decorator_order",
    cls: "notable",
    per: "day",
    capYear: 1,
    urgent: true,
    when: (s: State) =>
      s.clock.phase === "grow" &&
      s.clock.year >= CAT.decorator_order.fromYear &&
      s.clock.day >= D(CAT.decorator_order.date) &&
      s.clock.day < D(CAT.decorator_order.date) + 5 &&
      u01(s.seed, s.clock.year, "decorator") < CAT.decorator_order.chance,
    rate: () => 1,
    fire(s: State, ctx: Ctx) {
      const v =
        VT.cinderella.unlock <= s.clock.year &&
        s.patch.rows.some(
          (r) => r.variety === "cinderella" || r.plan?.variety === "cinderella",
        )
          ? "cinderella"
          : "classic";
      const D2 = L.decorator,
        V = vname(v);
      ctx.card({
        kind: "decorator",
        data: {
          speaker: "mayor",
          eyebrow: D2.eyebrow,
          title: D2.title,
          text: fill(D2.text, { Variety: V }),
          variety: v,
          choices: [
            {
              id: "yes",
              label: D2.yes,
              sub: fill(D2.yesSub, { Variety: V }),
              primary: true,
            },
            { id: "no", label: D2.no, sub: D2.noSub },
          ],
          defaultChoice: "no",
        },
      });
    },
  },
];
