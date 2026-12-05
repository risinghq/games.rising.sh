// This year's season in numbers.
import { OPEN, CLOSE } from "../calendar.js";
import { round2, sum } from "../util.js";
import type { State } from "../types.js";
import { TPS } from "./ctx.js";

// a weekend day in real minutes at 1x (actions per minute are per real minute, as a player feels them)
const DAY_MINUTES_1X = (CLOSE - OPEN) / TPS / 60;
/** This year's season in numbers (tools/simulate.mjs, the winter ledger, balance tests). */
export function seasonSummary(s: State) {
  const t = s.season.totals,
    c = t.conc,
    n = sum(c);
  let acc = 0,
    p95 = 0;
  for (let i = 0; i < c.length; i++) {
    acc += c[i] ?? 0;
    if (acc >= 0.95 * n) {
      p95 = i;
      break;
    }
  }
  return {
    families: t.families,
    served: t.served,
    turned: t.turned,
    walkoffs: t.walkoffs,
    revenue: t.revenue,
    weekday: t.weekday.amt,
    stars: t.starsN ? round2(t.starsSum / t.starsN) : null,
    R: round2(s.rep.R),
    conc95: p95,
    concMax: c.length - 1,
    bind: { ...t.bind },
    actsPerMin: t.acts.length
      ? round2(sum(t.acts) / t.acts.length / DAY_MINUTES_1X)
      : 0,
    actsPerDay: t.acts.length ? round2(sum(t.acts) / t.acts.length) : 0,
    goatAte: t.goatAte,
    tips: t.tips,
    honey: t.honey,
    rafts: t.rafts || 0,
    raftDays: t.raftDays || 0,
    starsHist: [...t.starsHist],
    why: Object.fromEntries(
      Object.entries(t.why).map(([k, v]) => [
        k,
        t.starsN ? round2(v / t.starsN) : 0,
      ]),
    ),
  };
}
