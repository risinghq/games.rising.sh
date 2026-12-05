// Morning and evening cards, and Panic Night.
import { T } from "../tuning.js";
import { isSaturday, dowName, label, EVE } from "../calendar.js";
import { makeRng, next } from "../rng.js";
import { round2, hash32, fill } from "../util.js";
import * as patch from "../patch.js";
import type { State, Ctx } from "../types.js";
import { baseY, expectedFamilies } from "./crowd.js";
import { L, S, vt, weekendIndex } from "./ctx.js";

// ------------------------------------------------------------ morning and evening cards
export function morningCard(s: State, ctx: Ctx) {
  const d = s.clock.day,
    fc = s.weather;
  ctx.card({
    kind: "morning",
    data: {
      title: fill(L.morning.title, { day: dowName(d, true) }),
      day: d,
      f: fc.f,
      heat: fc.heat,
      rain: fc.rain,
      expect: Math.round(expectedFamilies(s, d)),
      first:
        s.clock.year === S.tiers.fromYear &&
        weekendIndex(d) === 0 &&
        isSaturday(d),
      choices: [{ id: "open", label: L.morning.open, primary: true }],
      defaultChoice: "open",
    },
  });
}
export function eveningCard(s: State, ctx: Ctx) {
  const d = s.clock.day,
    day = s.season.day,
    fc = s.weather.forecast?.[0];
  const stock = s.patch.rows.reduce(
    (a, r) => ({
      prime: a.prime + r.stock.prime,
      green: a.green + r.stock.green,
      soft: a.soft + r.stock.soft,
    }),
    { prime: 0, green: 0, soft: 0 },
  );
  ctx.card({
    kind: "evening",
    data: {
      title: fill(L.evening.title, { day: `${dowName(d, true)}, ${label(d)}` }),
      day: d,
      served: day.served,
      turned: day.turned,
      walkoffs: day.walkoffs,
      arrived: day.arrived,
      rev: day.rev,
      byV: { ...day.byV },
      tips: day.tips,
      stars: day.starsN ? round2(day.starsSum / day.starsN) : null,
      R: round2(s.rep.R),
      byYou: day.byYou,
      maxRush: day.maxRush,
      best: day.best?.text || null,
      stock: { ...stock, barn: patch.barnStock(s, null, { soft: true }) },
      tomorrow:
        d >= EVE
          ? null
          : fc
            ? { day: fc.day, f: fc.f, heat: fc.heat, rain: fc.rain }
            : null,
      weighoff: d >= EVE,
      choices: [{ id: "ok", label: L.evening.ok, primary: true }],
      defaultChoice: "ok",
    },
  });
}

// ------------------------------------------------------------ Panic Night (Y3+, Fri Oct 30): everything sells
/** Run Halloween Panic Night (once a year from year 3): 0.5 x Base families who take anything, soft too, at full price. */
export function panicNight(s: State, ctx: Ctx) {
  const PN = T.calendar.panicNight;
  if (s.clock.year < PN.fromYear || s.season.panic?.y === s.clock.year)
    return null;
  const n = Math.round(S.panic * baseY(s)),
    r = makeRng(hash32(s.seed, s.clock.year, "panic"));
  let sold = 0,
    amt = 0;
  const grab = (large: boolean) => {
    for (const soft of [false, true])
      for (let i = 0; i < s.patch.rows.length; i++) {
        const row = s.patch.rows[i];
        if (!row) continue;
        for (const [v, b] of Object.entries(row.by)) {
          if (vt(v).large !== large || !(soft ? b.soft : b.prime)) continue;
          if (patch.take(s, i, v, 1, { soft })) return v;
        }
      }
    if (patch.barnTake(s, large ? null : "mini", 1))
      return large ? "classic" : "mini";
    return null;
  };
  for (let i = 0; i < n; i++) {
    const wants = [
      true,
      ...(next(r) < 0.3 ? [true] : []),
      ...(next(r) < 0.7 ? [false] : []),
      ...(next(r) < 0.7 ? [false] : []),
    ];
    for (const large of wants) {
      const v = grab(large);
      if (v) {
        sold++;
        amt += vt(v).price;
      }
    }
  }
  amt = round2(amt);
  if (amt) ctx.money(amt, "pumpkins");
  s.season.panic = { y: s.clock.year, n, sold, amt };
  s.season.totals.revenue = round2(s.season.totals.revenue + amt);
  const P = L.panic;
  ctx.card({
    kind: "panic",
    data: {
      speaker: "gran",
      eyebrow: P.eyebrow,
      title: P.title,
      text: fill(sold ? P.text : P.none, {
        n,
        sold,
        amt: `$${Math.round(amt)}`,
      }),
      n,
      sold,
      amt,
      choices: [{ id: "ok", label: P.ok, primary: true }],
      defaultChoice: "ok",
    },
  });
  ctx.emit({ type: "season/panic", n, sold, amt });
  ctx.story("panic", 32, { n, sold });
  return s.season.panic;
}
