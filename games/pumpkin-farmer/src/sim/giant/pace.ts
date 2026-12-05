// The pace line (plan §3.12).
import { T } from "../tuning.js";
import { WEIGHOFF } from "../calendar.js";
import { round3 } from "../util.js";
import type { State } from "../types.js";
import type { GiantPlant } from "../state.js";
import { GT, Lf } from "./ctx.js";
import { slowdown } from "./model.js";
import { hasFruit } from "./plants.js";

// ------------------------------------------------------------ [C] the pace line (plan §3.12)
// The latest tape's estimate projected along the public growth curve (T.giant.logistic x the late-season slowdown) to the
// weigh-off. It reads only the tape (est), the set day and T: never the hidden weight (a test greps for it). Give or take:
// T.giant.pace.err x the share of her growth still to come, so it narrows as the season goes. Vance's usual is his line's
// expected weight this year; kelp's share is the growth the kelp days added to this tape.
const curveCache = new Map();
function curve(setDay: number, t: number) {
  const k = `${setDay}|${t}`;
  if (!curveCache.has(k)) {
    let c = 0;
    for (let u = 0; u < t; u++) c += (Lf(u + 1) - Lf(u)) * slowdown(setDay + u);
    curveCache.set(k, c);
  }
  return curveCache.get(k);
}
export const vanceUsual = (s: State) => {
  const V = T.rivals.vance;
  return Math.round((V.W0 * (1 + V.g) ** (s.clock.year - 1)) / 10) * 10;
};
export function pace(s: State, p: GiantPlant = s.giant) {
  const m = p?.measures?.at(-1),
    P = GT.pace;
  if (!m || !hasFruit(p) || p.split === "blowout") return null;
  const t = Math.max(1, m.day - p.setDay),
    tW = WEIGHOFF - p.setDay,
    done = curve(p.setDay, t),
    all = curve(p.setDay, tW);
  const r10 = (x: number) => Math.round(x / P.round) * P.round,
    lb = (m.est * all) / done,
    left = Math.max(0, 1 - done / all);
  const share = p.days.set ? p.days.kelp / p.days.set : 0,
    km = GT.feed.kelp.mul - 1;
  return {
    lb: r10(lb),
    give: r10(Math.max(P.min, P.err * left) * lb),
    left: round3(left),
    vance: vanceUsual(s),
    kelp: share > 0 ? Math.round(m.est * (1 - 1 / (1 + km * share))) : 0,
  };
}
