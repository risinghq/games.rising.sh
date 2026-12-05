// The seal.
import { aisleZ } from "../layout.js";
import { weighted } from "../rng.js";
import { fill } from "../util.js";
import { alive } from "../giant.js";
import { MISCHIEF_LINES as ML, COATS } from "../lines-mischief.js";
import type { State, Ctx } from "../types.js";
import type { MischiefVisit } from "../state.js";
import { M, SPOT, endVisit, growingIdx, keyed, u } from "./ctx.js";

// ------------------------------------------------------------ the seal
export function sealCoat(s: State) {
  const met = new Set(s.mischief.coats);
  return weighted(
    keyed(s, "coat"),
    COATS.map(
      (c) => [c, met.has(c) ? 1 : M.seal.newCoat] satisfies [string, number],
    ),
  );
}
export interface SealSpot {
  kind: string;
  x: number;
  z: number;
  row?: number;
}
export function sealSpot(s: State): SealSpot {
  const g = s.giant;
  if (g && !g.shade && alive(g) && s.unlocks.patch && u(s, "sealGiant") < 0.35)
    return { kind: "giant", ...SPOT.giantSide };
  const rows = growingIdx(s);
  if (rows.length && s.unlocks.patch && u(s, "sealRow") < 0.5) {
    const i = rows[Math.floor(u(s, "sealRowI") * rows.length)];
    if (i != null) return { kind: "row", row: i, x: 6.0, z: aisleZ(i) + 0.1 };
  }
  return { kind: "beach", ...SPOT.beach };
}
export function sealText(s: State) {
  const v = s.mischief.visit;
  if (v?.spot === "row" && v.row != null)
    return fill(ML.seal.row, { r: v.row + 1 });
  return v?.spot === "giant" ? ML.seal.giant : ML.seal.beach;
}
// she stays at least stay[0] days, then leaves the first morning Marlene lifts (f < liftF), and at most stay[1] days
export function sealDay(s: State, ctx: Ctx, v: MischiefVisit) {
  const n = s.clock.day - v.day;
  const [minStay, maxStay] = M.seal.stay;
  if (
    (n >= minStay && s.weather.f < M.seal.liftF && !s.weather.rain) ||
    n >= maxStay
  )
    endVisit(s, ctx, "lift", ML.seal.leave);
}
