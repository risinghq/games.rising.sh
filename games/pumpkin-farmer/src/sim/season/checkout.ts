// Checkout (Gran, Dez, you): the front of the queue, serving, reviews.
import { T } from "../tuning.js";
import { QUEUE } from "../layout.js";
import { next } from "../rng.js";
import { clamp, round2, round3, fill, sum, own } from "../util.js";
import { hired } from "../economy.js";
import * as patch from "../patch.js";
import type { State, Ctx } from "../types.js";
import type { Family } from "../state.js";
import { mod } from "./crowd.js";
import { CAT, L, S, SP, VT, atStand, moment } from "./ctx.js";
import { leave } from "./exit.js";
import { viralRoll } from "./incidents.js";
import { near } from "./paths.js";
import { famById } from "./state.js";

// ------------------------------------------------------------ checkout (Gran, Dez, you)
export const TIERS = ["bargain", "fair", "premium"];
export const tierMul = (s: State) =>
  s.clock.year >= S.tiers.fromYear
    ? (own(
        {
          bargain: S.tiers.bargain,
          fair: S.tiers.fair,
          premium: S.tiers.premium,
        } satisfies Record<string, number>,
        s.season.tier,
      ) ?? 1)
    : 1;
export const frontFamily = (s: State) =>
  s.season.queue.length ? famById(s, s.season.queue[0]) : null;
/** The front family is at the counter and can be rung up. */
export function queueReady(s: State) {
  const f = frontFamily(s);
  const head = QUEUE[0];
  return (
    !!f &&
    !!head &&
    f.state === "queue" &&
    near(f, head.x, head.z, S.queueReady)
  );
}

export function serve(
  s: State,
  ctx: Ctx,
  f: Family | null | undefined,
  by: string,
) {
  if (!f) return;
  const day = s.season.day,
    tot = s.season.totals,
    you = s.season.you,
    m = s.clock.minute,
    y = s.clock.year;
  const tm = f.type === "panic" ? 1 : tierMul(s);
  let amount = 0;
  for (const c of f.cart) {
    const p = round2(
      (c.tr ? VT.classic.price : (own(VT, c.v) ?? VT.classic).price) *
        (c.soft && f.type !== "panic" ? T.patch.aging.softPrice : 1) *
        tm,
    );
    amount = round2(amount + p);
    day.byV[c.v] = round2((day.byV[c.v] || 0) + p);
    tot.byV[c.v] = round2((tot.byV[c.v] || 0) + p);
  }
  // the price board (Y2+): Bargain pleases the price-sensitive, Premium grates (Day-Trippers don't care)
  if (y >= S.tiers.fromYear && f.type !== "day" && f.type !== "panic") {
    if (s.season.tier === "bargain" && f.type === "old")
      mod(f, "bargain", S.sat.bargain);
    if (s.season.tier === "premium")
      mod(
        f,
        "premium",
        f.type === "old" ? S.sat.premiumSensitive : S.sat.premiumOther,
      );
  }
  const waited = Math.max(0, f.wait - S.queue.waitFree);
  mod(
    f,
    "wait",
    -Math.min(S.queue.maxPenalty, Math.floor(waited / S.queue.perTicks)),
  );
  if (f.dead) mod(f, "playDead", S.sat.playDead); // she gasps awake at the till
  if (s.patch.shinies.some((x) => x.state === "display"))
    mod(f, "shiny", CAT.shiny.displaySat);
  let rush = 0,
    tips = 0,
    honey = 0;
  if (by === "you") {
    rush =
      m - you.last <= S.rush.window ? Math.min(S.rush.max, you.rush + 1) : 1;
    you.rush = rush;
    you.last = m;
    day.byYou++;
    if (rush >= 2) tips = round2(amount * S.rush.tip * rush);
    day.maxRush = Math.max(day.maxRush, rush);
    if (rush >= 4) moment(s, 12 + rush, fill(L.moments.rush, { n: rush }));
    tot.rushTips = round2(tot.rushTips + tips);
  }
  if (next(f.rng) < T.patch.hives.honeyBuy && patch.honeyTake(s, 1))
    honey = S.honeyPrice;
  if (
    f.species === "beaver" &&
    f.fulls.length &&
    sum(f.fulls) / f.fulls.length >= (SP.beaver.tipFull ?? Infinity)
  ) {
    const [lo = 0, hi = 0] = SP.beaver.tips ?? [];
    tips = round2(tips + lo + Math.floor(next(f.rng) * (hi - lo + 1)));
  }
  if (amount) ctx.money(amount, "pumpkins");
  if (honey) ctx.money(honey, "honey");
  if (tips) ctx.money(tips, "tips");
  day.rev = round2(day.rev + amount + honey + tips);
  day.tips = round2(day.tips + tips);
  day.honey += honey;
  day.served++;
  tot.revenue = round2(tot.revenue + amount + honey + tips);
  tot.tips = round2(tot.tips + tips);
  tot.honey += honey;
  tot.served++;
  if (f.wait > S.queue.waitFree * 2) tot.bind.checkout += 0.25; // a long wait costs goodwill, not the sale (a walk-off is 1)
  ctx.emit({
    type: "season/served",
    id: f.id,
    by,
    amount: round2(amount + honey + tips),
    rush,
    tips,
    n: f.cart.length,
    x: f.x,
    z: f.z,
  });
  if (by === "you") {
    ctx.emit({ type: "coins", amount: amount + honey + tips, x: f.x, z: f.z });
    if (rush >= 2) ctx.emit({ type: "season/rush", n: rush });
  }
  f.kids.forEach((k) => {
    if (k.got) k.hop = 1;
  });
  finish(s, ctx, f);
  const qi = s.season.queue.indexOf(f.id);
  if (qi >= 0) s.season.queue.splice(qi, 1);
  leave(s, ctx, f);
  if (by === "you") ctx.goalDone("ringUp");
}
// Stars, reputation, buzz counters, the review ticker.
export function finish(
  s: State,
  ctx: Ctx,
  f: Family,
  forced?: number | undefined,
) {
  const sat = clamp(f.sat, S.sat.min, S.sat.max);
  const stars =
    forced ?? clamp(Math.round(sat / S.stars.div), S.stars.min, S.stars.max);
  f.stars = stars;
  const day = s.season.day,
    tot = s.season.totals;
  day.starsSum += stars;
  day.starsN++;
  tot.starsSum += stars;
  tot.starsN++;
  tot.starsHist[stars - 1] = (tot.starsHist[stars - 1] ?? 0) + 1;
  for (const k in f.why) tot.why[k] = (tot.why[k] || 0) + (f.why[k] ?? 0); // what moved satisfaction, summed (tuning)
  if (stars === 5 && f.type === "photo") {
    day.photo5++;
    viralRoll(s, ctx, f);
  }
  if (stars <= 2) day.low++;
  s.rep.R = round3(clamp(s.rep.R + S.R.k * (stars - s.rep.R), 1, 5));
  review(s, ctx, f, stars);
}
// A line nobody has posted lately: the species' own voice about half the time, else the general pool for the cause.
// Recent lines (the last S.review.fresh) are skipped while an unused one is left.
function reviewLine(
  s: State,
  f: Family,
  mine: readonly string[] | null | undefined,
  pool: readonly string[] | undefined,
) {
  const recent = (s.season.recentLines ||= []);
  const fresh = (xs: readonly string[] | null | undefined) =>
    (xs || []).filter((t) => !recent.includes(t));
  const sp = fresh(mine),
    gen = fresh(pool);
  let list: readonly string[] =
    sp.length && (!gen.length || next(f.rng) < 0.5) ? sp : gen;
  if (!list.length) list = (mine || []).concat(pool || []);
  if (!list.length) return null;
  const text = list[Math.floor(next(f.rng) * list.length)];
  if (text === undefined) return null;
  recent.push(text);
  if (recent.length > S.review.fresh) recent.shift();
  return text;
}
function review(s: State, ctx: Ctx, f: Family, stars: number) {
  if (!(stars === 1 || stars === 5 || next(f.rng) < S.review.chance)) return;
  const ws = Object.entries(f.why);
  if (!ws.length) return;
  const pos = ws.filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]),
    neg = ws.filter(([, v]) => v < 0).sort((a, b) => a[1] - b[1]);
  const cause = (
    stars >= 4
      ? pos[0]
      : stars <= 2
        ? neg[0]
        : (Math.abs(pos[0]?.[1] || 0) >= Math.abs(neg[0]?.[1] || 0)
            ? pos[0]
            : neg[0]) ||
          pos[0] ||
          neg[0]
  )?.[0];
  if (cause === undefined) return;
  const need = own(L.reviewsSpNeed, `${f.species}.${cause}`);
  const mine =
    need && !f.cart.some((c) => c.v === need)
      ? null
      : own(own(L.reviewsSp, f.species) ?? {}, cause);
  const text = reviewLine(s, f, mine, own(L.reviewsBy, cause));
  if (!text) return;
  const rv = {
    stars,
    species: f.species,
    text,
    cause,
    d: s.clock.day,
    m: s.clock.minute,
  };
  s.season.reviews.unshift(rv);
  if (s.season.reviews.length > S.review.keep)
    s.season.reviews.length = S.review.keep;
  ctx.emit({ type: "season/review", ...rv });
  if (stars === 5) moment(s, 8, `“${text}”`);
}
export function checkoutTick(s: State, ctx: Ctx) {
  if (s.season.whale || !s.season.queue.length) return; // checkout freezes while everybody watches the whale
  const g = s.season.gran,
    dz = s.season.dez,
    you = s.season.you;
  if (atStand(s) && you.buffer > 0 && queueReady(s)) {
    you.buffer--;
    serve(s, ctx, frontFamily(s), "you");
  }
  if (!g.direct) {
    if (queueReady(s)) {
      if (++g.t >= S.servers.gran) {
        g.t = 0;
        serve(s, ctx, frontFamily(s), "gran");
      }
    }
  }
  if (hired(s, "dez") && !dz.away) {
    if (queueReady(s)) {
      if (++dz.t >= S.servers.dez) {
        dz.t = 0;
        serve(s, ctx, frontFamily(s), "dez");
      }
    }
  }
  if (s.prefs.relaxedRegister && atStand(s)) {
    if (queueReady(s)) {
      if (++you.auto >= S.servers.gran) {
        you.auto = 0;
        serve(s, ctx, frontFamily(s), "relaxed");
      }
    }
  }
}
