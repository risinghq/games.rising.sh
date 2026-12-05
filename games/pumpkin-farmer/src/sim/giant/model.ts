// The growth model's pieces: chart, water, light, stress.
import { own } from "../util.js";
import * as gen from "../genetics.js";
import type { State } from "../types.js";
import type { GiantPlant } from "../state.js";
import { CAT, D, GT } from "./ctx.js";

// ------------------------------------------------------------ the model's pieces
export const ottOf = (wc: number) =>
  (Math.max(wc, 0.01) / GT.ott.a) ** (1 / GT.ott.b);
export const chartOf = (ott: number) => GT.ott.a * ott ** GT.ott.b;
export function cWater(m: number) {
  const [[a, va], [b, vb]] = GT.water,
    W = GT.waterTop;
  return m < a
    ? va
    : m < b
      ? vb
      : W.base + W.add * Math.min(1, (m - W.from) / W.span);
}
// the sail up costs growth: a little on a clear day, more on a foggy one (she needs what light Marlene leaves her)
export function cLight(f: number, heat: boolean, shade: boolean) {
  if (heat) return shade ? 1 : GT.shade.heatDownGrowth;
  return (
    (1 - GT.light.k * (f - GT.light.mid)) *
    (shade ? (f > GT.shade.fogF ? GT.shade.upFog : GT.shade.upGrowth) : 1)
  );
}
// S(d): 1 until Sep 20, linear to 0.3 by Oct 20, then 0.3
export function slowdown(d: number) {
  const a = D(GT.slowdown.from),
    b = D(GT.slowdown.to),
    fl = GT.slowdown.floor;
  return d <= a ? 1 : d >= b ? fl : 1 - ((1 - fl) * (d - a)) / (b - a);
}
export const target = (regime: string) =>
  own(GT.regime, regime) ?? GT.regime.normal;
export const feedCost = (feed: string | null | undefined) =>
  (feed ? own(GT.feed, feed)?.cost : undefined) ?? 0;
export const feedOf = (s: State) => s.giant.fedToday || "none";
export const kelpIn = (feed: string) => feed === "kelp" || feed === "both";
export const fishIn = (feed: string | undefined) =>
  feed === "fish" || feed === "both";
export function stressOf(s: State, p: GiantPlant) {
  const st = GT.stress,
    m = p.m,
    f = s.weather.f,
    heat = !!s.weather.heat,
    g = s.giant;
  const base =
    m < st.dry[0]
      ? st.dry[1]
      : m <= st.mid[0]
        ? st.mid[1]
        : st.mid[1] + st.wetSlope * (m - st.mid[0]);
  const x =
    base *
    (p.swing > 0 ? GT.swing.mul : 1) *
    (heat && !g.shade ? GT.shade.heatDownStress : 1) *
    (fishIn(feedOf(s)) ? GT.fishStress : 1) *
    (p.cull === "stump" ? GT.cull.stumpStress : 1) *
    (p.twins ? CAT.twin_fruit.stress : 1) *
    gen.phenotype(p.genome).tough *
    (1 + st.F * (p.F || 0)) *
    (1 - st.fog * f);
  return Math.min(x, st.cap);
}
