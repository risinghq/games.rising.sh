// The forecast bar: October walked weekend by weekend.
import { T } from "../tuning.js";
import { dayOf, weekends, weekendIndex, LAST_DAY, EVE } from "../calendar.js";
import type { State } from "../types.js";
import { OCT1, P, SEP1, SH, VARIETIES, specOf } from "./ctx.js";
import {
  ghost,
  projectDemand,
  projectRow,
  type Projection,
} from "./projection.js";
import { displayVariety, planted, rowsOf } from "./rows.js";

export interface WantWeights {
  w: number[];
  large: number;
  mini: number;
}
export interface Supply {
  v: string;
  n: number;
  ripe: number;
  soft: number;
  large: boolean;
  p: number;
  r: number;
  k: number;
}
export interface Weekend {
  i: number;
  past: boolean;
  needL: number;
  needM: number;
  gotL: number;
  gotM: number;
  by: Record<number, number>;
}
export function walkOctober(
  s: State,
  swap: { row: number; proj: Projection | null } | null,
  K: WantWeights | null = null,
) {
  const kw = (wi: number) => (K && wi >= 0 ? (K.w[wi] ?? 1) : 1),
    kL = K?.large ?? 1,
    kM = K?.mini ?? 1;
  const d0 = Math.max(s.clock.day, OCT1),
    today = s.clock.day,
    [wa, wb] = SH.spread;
  const base: Supply[] = [];
  rowsOf(s).forEach((_row, r) => {
    const pr = swap && swap.row === r ? swap.proj : projectRow(s, r),
      k = Math.round((pr?.whisker || 0) * wa);
    for (const c of pr?.cohorts || []) {
      const sp = specOf(c.v);
      if (sp)
        base.push({
          v: c.v,
          n: c.n,
          ripe: c.ripe,
          soft: c.soft,
          large: sp.large,
          p: sp.price,
          r,
          k: c.ripe > today ? k : 0,
        });
    }
  });
  for (const l of s.patch.barnLots) {
    const sp = specOf(l.v);
    if (l.st !== "prime" || !sp) continue;
    const left = Math.max(0, (sp.prime - l.age) / P.aging.barn);
    base.push({
      v: l.v,
      n: l.n,
      ripe: -1,
      soft: s.clock.day + Math.round(left),
      large: sp.large,
      p: sp.price,
      r: -1,
      k: 0,
    });
  }
  const wk: Weekend[] = weekends().map((w) => ({
    i: w.i,
    past: w.sun < d0,
    needL: 0,
    needM: 0,
    gotL: 0,
    gotM: 0,
    by: {},
  }));
  const dem: ReturnType<typeof projectDemand>[] = [],
    mix = wantMix(s);
  for (let t = d0; t <= EVE; t++) dem.push(projectDemand(s, t));
  let needL = 0,
    gotL = 0,
    needM = 0,
    gotM = 0,
    val = 0;
  // fruit still to ripen has its give-or-take: one summer in four runs early (every unripe row a x its whisker early, all
  // together: it's the weather), one in four late. The crates are the three summers' weighted average: an honest projection
  // that doesn't flip on a one-day shift at a weekend's edge, and that knows a plan with no slack spoils when summer's warm.
  const summers = base.some((c) => c.k >= 1)
    ? ([
        [-1, wb],
        [0, 1 - 2 * wb],
        [1, wb],
      ] satisfies [number, number][])
    : ([[0, 1]] satisfies [number, number][]);
  // (flat arrays, no copies: this runs every morning of the summer and on every frame of a drag)
  const N = base.length,
    left = new Float64Array(N),
    lists = new Map<string, number[]>(),
    big: number[] = [],
    small: number[] = [];
  const subs = mix.large.length > 1;
  for (const [sg, f] of summers) {
    const ord = Array.from({ length: N }, (_, i) => i).sort((a, b) => {
      const x = base[a],
        y = base[b];
      return x && y ? x.soft + sg * x.k - (y.soft + sg * y.k) : 0;
    });
    lists.clear();
    big.length = 0;
    small.length = 0;
    for (const i of ord) {
      const c = base[i];
      if (!c) continue;
      left[i] = c.n;
      let l = lists.get(c.v);
      if (!l) lists.set(c.v, (l = []));
      l.push(i);
      (c.large ? big : small).push(i);
    }
    // oldest fruit first, from one list of pools
    const serve = (
      t: number,
      want: number,
      idx: number[],
      w: Weekend | null,
    ) => {
      let rest = want;
      for (let j = 0; j < idx.length && rest > 0; j++) {
        const i = idx[j] ?? 0,
          c = base[i],
          have = left[i] ?? 0;
        if (!c) continue;
        const sh = sg * c.k;
        if (have <= 0 || t < c.ripe + sh || t >= c.soft + sh) continue;
        const k = Math.min(have, rest);
        left[i] = have - k;
        rest -= k;
        val += f * k * c.p;
        if (w) w.by[c.r] = (w.by[c.r] ?? 0) + f * k;
      }
      return want - rest;
    };
    for (let t = d0; t <= EVE; t++) {
      const wi = weekendIndex(t),
        w = wk[wi] ?? null,
        dm = dem[t - d0],
        kk = kw(wi);
      if (!dm) continue;
      // big: each variety's own wants (year 1: all Classics), then half of what's left takes another big one (season.js)
      let want = 0,
        got = 0,
        short = 0;
      for (const [v, sh] of mix.large) {
        const n =
            (dm.large * kL * sh + dm.mini * kM * (mix.weird[v] ?? 0)) * kk,
          list = lists.get(v),
          g = list ? serve(t, n, list, w) : 0;
        want += n;
        got += g;
        short += n - g;
      }
      if (short > 0 && subs)
        got += serve(t, short * T.season.substitute, big, w);
      const wm = dm.mini * kM * kk,
        gm = serve(t, wm, small, w);
      needL += f * want;
      gotL += f * got;
      needM += f * wm;
      gotM += f * gm;
      if (w) {
        w.needL += f * want;
        w.gotL += f * got;
        w.needM += f * wm;
        w.gotM += f * gm;
      }
    }
  }
  return { wk, needL, gotL, needM, gotM, val };
}
// [B] Who wants which big pumpkin (season.js newFamily, in expectation): year 1 all Classics; from year 2 each species' taste
// (a photo family weights the photogenic ones) times the fad's expected pull (its confidence, never whether it holds), and a
// kid's "weird one" (per mini want) shared among the unlocked Warty and White. { large: [[v, share]], weird: { v: perMini } }
function wantMix(s: State): {
  large: [string, number][];
  weird: Record<string, number>;
} {
  const y = s.clock.year,
    SPx = T.species,
    Wt = SPx.wants,
    F = SPx.fads,
    f = s.patch?.fad;
  if (y < Wt.weirdFromYear) return { large: [["classic", 1]], weird: {} };
  const large = VARIETIES.filter((v) => {
    const sp = specOf(v);
    return !!sp?.large && sp.unlock <= y;
  });
  const fadE = (v: string) =>
    f && v === f.variety
      ? f.confidence * F.hold + (1 - f.confidence) * F.fizzle
      : 1;
  const share: Record<string, number> = Object.fromEntries(
      large.map((v) => [v, 0]),
    ),
    TY = SPx.types.photo;
  const noWeights: Record<string, number> = {},
    photoWeights: Record<string, number> = TY.weights;
  for (const sp of SPx.list) {
    const pr: Record<string, number> = SPx[sp].prefs,
      photo = sp === "fox" ? TY.fox : TY.share;
    const groups: [number, Record<string, number>][] = [
      [1 - photo, noWeights],
      [photo, photoWeights],
    ];
    for (const [pp, tw] of groups) {
      const ws = large.map((v) => (pr[v] ?? 1) * (tw[v] ?? 1) * fadE(v)),
        total = ws.reduce((a, b) => a + b, 0);
      large.forEach((v, i) => {
        share[v] =
          (share[v] ?? 0) + (pp * (ws[i] ?? 0)) / total / SPx.list.length;
      });
    }
  }
  const odd = ["warty", "white"].filter(
      (v) => (specOf(v)?.unlock ?? Infinity) <= y,
    ),
    weird: Record<string, number> = {};
  for (const v of odd) weird[v] = Wt.weird / (1 - Wt.weird) / odd.length; // per mini want (projectDemand's mini has the weird ones out)
  return {
    large: large.map((v): [string, number] => [v, share[v] ?? 0]),
    weird,
  };
}

/**
 * Walk October with the projected supply (every row's timeline plus the barn) against projected demand, oldest
 * fruit first, and report how many wants each weekend would meet. `swap` replaces one row's projection (the ghost).
 * @returns {{ weekends: [{ i, met, large, mini }], largeMet, miniMet }}
 */
export function projectSeason(
  s: State,
  swap?: { row: number; proj: Projection } | null,
) {
  const W = walkOctober(s, swap ?? null);
  return {
    weekends: W.wk.map((w) => ({
      i: w.i,
      past: w.past,
      met: w.needL + w.needM ? (w.gotL + w.gotM) / (w.needL + w.needM) : 0,
      large: w.needL ? w.gotL / w.needL : 0,
      mini: w.needM ? w.gotM / w.needM : 0,
    })),
    largeMet: W.needL ? W.gotL / W.needL : 0,
    miniMet: W.needM ? W.gotM / W.needM : 0,
  };
}

/** Everything the Row sheet's ripeness forecast bar draws (Sep 1 - Oct 31), with the ghost for (variety, day). */
export function forecastBar(
  s: State,
  { row: sel = null, variety = null, day = s.clock.day } = {},
) {
  const from = SEP1,
    to = LAST_DAY,
    today = s.clock.day;
  const rows = rowsOf(s).map((row, r) => {
    if (!row.open) return { row: r, closed: true };
    const proj = projectRow(s, r);
    return {
      row: r,
      v: displayVariety(row),
      planned: !planted(row) && !!row.plan,
      proj,
      hist: s.patch.hist[r] || [],
    };
  });
  const g = variety ? ghost(s, variety, Math.max(day, today)) : null;
  const cover = projectSeason(
    s,
    g && sel != null ? { row: sel, proj: g } : null,
  );
  return {
    from,
    to,
    today,
    weekends: weekends(),
    weighoff: dayOf(T.calendar.weighoff),
    rows,
    ghost: g,
    cover,
  };
}
