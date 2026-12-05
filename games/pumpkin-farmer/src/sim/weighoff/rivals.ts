// The rivals' year: rolled on Apr 1 from the rivals stream, and who is attending.
import type { RivalId } from "../tuning.js";
import { next, gauss, pick } from "../rng.js";
import { round3, tabulate } from "../util.js";
import * as giant from "../giant.js";
import type { State, Ctx } from "../types.js";
import type { WeighoffRival } from "../state.js";
import { L, NW, RIVALS, RV, WO, gagW, hrng } from "./ctx.js";

// ------------------------------------------------------------ the rivals' year (rolled on Apr 1 from the 'rivals' stream)
// W = W0 (1 + g)^(y - 1) exp(N(0, sd)); their own tape reads ~4.5% either side; published = chart x (1 + boast).
// Every rival gets the same five draws every year, attending or not, so the stream never shifts.
// `vowed` is the rival you beat last year: +6% (the rubber band).
export function rollYear(s: State, ctx: Ctx, vowed: RivalId | null) {
  const r = ctx.rng("rivals"),
    y = s.clock.year;
  const rivals = tabulate(RIVALS, (id): WeighoffRival => {
    const R = RV[id],
      z = gauss(r),
      zt = gauss(r),
      uDq = next(r),
      uShow = next(r),
      zp = gauss(r);
    const legit = !R.gag || y >= (R.legitFromYear ?? Infinity);
    let W: number,
      show = true,
      dq = uDq < R.dq;
    if (R.gag && !legit) {
      W = gagW(y);
      dq = true;
    } else if (R.gag)
      W = R.W0 * (1 + R.g) ** (y - (R.legitFromYear ?? 0)) * Math.exp(R.sd * z);
    else W = R.W0 * (1 + R.g) ** (y - 1) * Math.exp(R.sd * z);
    const vows = vowed === id;
    if (vows) W *= 1 + RV.rubberBand;
    if (R.noShow) show = uShow >= R.noShow;
    if (R.fromYear) show = y >= R.fromYear && uShow < (R.attends ?? 1);
    W = Math.round(W);
    const chart = Math.round(W / (1 + WO.rivalTape * zt));
    const est = !legit
      ? null
      : R.boast === null
        ? null
        : Math.round(chart * (1 + (R.boast ?? 0)));
    return {
      id,
      W,
      chart,
      est,
      dq,
      show,
      gag: !legit,
      vows,
      pretty: zp,
      name: pick(hrng(s, "name", id), L.giantNames[id]),
    };
  });
  return { rivals, rolls: { heist: next(r), swarm: next(r) } };
}
// The rivals attending this year (the gag raccoons always come; Mavis may not; Lindqvist only when the ferry runs).
export const rivalField = (s: State) =>
  RIVALS.flatMap((id) => {
    const r = s.weighoff.rivals[id];
    return r.show ? [r] : [];
  });

// The September Crier's boasts (giant.js asks for these): Big Tom +20%, Vance accurate, Hoot +5%, Mavis won't say,
// Vale -5%, and Ingrid Lindqvist when she is coming. [{ id, name, est }]
export function crierBoasts(s: State) {
  const f = s.weighoff.rivals,
    order = [
      "tom",
      "vance",
      "hoot",
      "mavis",
      "vale",
      "lindqvist",
    ] satisfies RivalId[];
  return order.flatMap((id) => {
    const r = f[id];
    return r.show && !r.gag ? [{ id, name: RV[id].name, est: r.est }] : [];
  });
}
// Heist interest (design §8): 0.3 + 0.3 told the Crier + 0.2 fish + 0.2 your estimate is top 2. The chance the crew comes.
export function heistInterest(s: State) {
  const I = NW.interest,
    mine = giant.enterable(s).map((p) => giant.publishedEstimate(s, p));
  const theirs = rivalField(s)
    .filter((x) => !x.gag)
    .flatMap((x) => (x.est !== null && x.est > 0 ? [x.est] : []));
  const best = Math.max(0, ...mine),
    top2 = mine.length > 0 && theirs.filter((e) => e > best).length < 2;
  return round3(I.base + giant.heistInterest(s) + (top2 ? I.top2 : 0));
}
