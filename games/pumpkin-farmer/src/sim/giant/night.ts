// Overnight: growth, moisture, creaks, scald.
import { T } from "../tuning.js";
import { gauss, chance } from "../rng.js";
import { clamp, round2, round3 } from "../util.js";
import { line } from "../story.js";
import { isActive } from "../events.js";
import type { State, Ctx } from "../types.js";
import type { GiantPlant } from "../state.js";
import { creakStep, startCreak } from "./creaks.js";
import { CAT, D, GL, GT, Lf, feedRow } from "./ctx.js";
import { cLight, cWater, feedOf, kelpIn, slowdown, stressOf } from "./model.js";
import { alive } from "./plants.js";
import { secretMul } from "./rituals.js";
import { addScar, updateSecret } from "./weight.js";

// ------------------------------------------------------------ overnight: growth, moisture, creaks, scald, soft spots
export function night(s: State, ctx: Ctx, p: GiantPlant, d: number) {
  const g = s.giant,
    f = s.weather.f,
    heat = !!s.weather.heat,
    rng = ctx.rng("giant"),
    feed = feedOf(s);
  if (p.transplantDay == null) return;
  let gain = 0;
  if (alive(p)) {
    const t = d - p.setDay;
    const Q =
      cWater(p.m) *
      feedRow(feed).mul *
      cLight(f, heat, g.shade) *
      (1 + GT.qNoise * gauss(rng));
    gain =
      p.secret.potEff *
      (Lf(t + 1) - Lf(t)) *
      slowdown(d) *
      Q *
      (p.cracked ? GT.cracked : 1) *
      (p.stemCrack ? GT.rotate.growth : 1) *
      (isActive(s, "quarter_sun") ? CAT.quarter_sun.growth : 1) *
      secretMul(s, p, "growth");
    gain = Math.max(0, gain);
    p.wc = round2(p.wc + gain);
    p.gain = round2(gain);
    p.t = t + 1;
    p.days.set++;
    if (kelpIn(feed)) p.days.kelp++;
    if (g.regime === "heavy") p.days.heavy++;
    if (g.radio) p.days.radio++;
    if (gain > 0)
      ctx.emit({ type: "giant/grow", plot: p.plot, gain: Math.round(gain) });
  } else if (p.setDay == null) {
    p.pre.days++;
    if (p.m >= GT.goodWater[0] && p.m <= GT.goodWater[1] && p.swing <= 0)
      p.pre.good++;
    if (kelpIn(feed)) p.pre.kelp++;
  }
  const peak =
    p.secret.potEff > 0 ? (p.secret.potEff * GT.logistic.k) / GT.peakDiv : 1;
  const ratio = alive(p) ? gain / peak : 0;
  const st = stressOf(s, p);
  p.stressHist = [...p.stressHist.slice(-7), round3(st)];
  if (alive(p)) {
    creakStep(s, ctx, p, d, st, ratio);
    // sunscald: from Aug 1, shade down on a clear or heat-wave day (x2 on a Quarter Sun Day), at most 3 marks
    const S = GT.shade;
    if (
      !g.shade &&
      d >= D(S.scaldFrom) &&
      (heat || f < T.weather.effects.sunscaldF) &&
      p.scarsBy.sunscald < S.maxScald &&
      !p.split &&
      chance(
        rng,
        S.sunscald *
          (isActive(s, "quarter_sun") ? CAT.quarter_sun.sunscald : 1),
      )
    ) {
      addScar(s, p, "sunscald", 1);
      if (heat && g.wave && p.plot === 1) g.wave.scalds++; // [C] for Hal's receipt when the heat breaks
      ctx.emit({ type: "giant/scald", plot: p.plot });
      ctx.emit({
        type: "toast",
        text: line(s, GL.scald, { name: p.name || "Her" }),
        cls: "warn",
      });
    }
    // a soft spot while she sits in October: treated like a creak (telegraphed, and the Treat button clears it)
    if (
      !p.creaking &&
      !p.split &&
      d >= D(GT.softSpot.from) &&
      chance(rng, GT.softSpot.rate)
    )
      startCreak(s, ctx, p, d, false, true);
  }
  // giant moisture overnight: m -= 0.06 + 0.10 (1 - f) + 0.05 gain/peak + 0.08 heat
  const M = GT.moisture;
  p.mHist = [...p.mHist.slice(-(GT.swing.days - 1)), round3(p.m)];
  p.m = round3(
    clamp(
      p.m -
        (M.base + M.sun * (1 - f) + M.growth * ratio + M.heat * (heat ? 1 : 0)),
      0,
      1,
    ),
  );
  if (p.swing > 0) p.swing--;
  updateSecret(s, p);
}
