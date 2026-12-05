// Growth, fruit set and ripening (design §4).
import { isWeekend } from "../calendar.js";
import { round2, round3, fill, sum } from "../util.js";
import { has } from "../economy.js";
import type { State, Ctx } from "../types.js";
import type { PatchReportRowLost, PatchRow } from "../state.js";
import { D, FJ, G, P, SH, specOf, yieldOf } from "./ctx.js";
import { PATCH_LINES as LINES, vname } from "./lines.js";
import { climF } from "./climate.js";
import { octOf, repOf } from "./report.js";
import { cohortL } from "./rows.js";
import { maybeShiny } from "./shinies.js";

// ------------------------------------------------------------ growth, set and ripening (§4)
export const growthOn = (f: number, heat: number | boolean) =>
  heat ? G.heat : G.base - G.fog * f;
export const frozen = (s: State) => s.clock.day >= D(P.moisture.frozenFrom);
function beeMul(s: State, row: PatchRow) {
  return 1 + P.bees.perHive * s.patch.hives * (row.sprayed ? 0 : row.beeFrac);
}
export const compost = (s: State) => (has(s, "compost") ? P.compost : 1);

// n = round(yield x health x (1 + 0.03 x hives x beeFrac) x compost), split into 5 cohorts (largest remainder)
function setFruit(s: State, row: PatchRow) {
  const variety = row.variety;
  if (variety === null) return;
  row.beeFrac = row.beeDays
    ? row.beeGood / row.beeDays
    : s.weather.f < P.bees.f
      ? 1
      : 0;
  const n = Math.round(
    yieldOf(variety) * row.health * beeMul(s, row) * compost(s),
  );
  row.set = n;
  row.setDay = s.clock.day;
  const { offsets, shares } = P.cohorts;
  const raw = shares.map((k) => k * n),
    base = raw.map(Math.floor);
  let left = n - sum(base);
  raw
    .map((x, i) => ({ rem: x - (base[i] ?? 0), i }))
    .sort((a, b) => b.rem - a.rem)
    .forEach(({ i }) => {
      if (left-- > 0) base[i] = (base[i] ?? 0) + 1;
    });
  row.fruit = row.fruit.filter((c) => c.off == null);
  offsets.forEach((off, i) =>
    row.fruit.push({
      v: variety,
      n: base[i] ?? 0,
      off,
      st: "green",
      age: 0,
      sa: 0,
      tr: false,
    }),
  );
  const R = repOf(s, row);
  if (R) {
    R.set = n;
    R.beeFrac = round2(row.sprayed ? 0 : row.beeFrac);
  }
}

export function growRow(s: State, ctx: Ctx, r: number, row: PatchRow) {
  const w = s.weather,
    spec = specOf(row.variety);
  if (!spec) return;
  if (row.progress >= spec.dtm + (P.cohorts.offsets.at(-1) ?? 0)) return;
  const dry = !frozen(s) && s.patch.moisture < G.dryBelow,
    g = growthOn(w.f, w.heat);
  row.progress = round3(
    row.progress + g * (dry ? G.dryMul : 1) * (row.slow > 0 ? FJ.slowMul : 1),
  );
  if (row.slow > 0) row.slow--;
  // [B] the days it lost, for the slips and the tally: a dry day costs (1 - dryMul) of a day's growth, a pea-soup day what
  // it fell short of the month's usual weather
  if (row.lost) {
    if (dry) row.lost.dry = round3(row.lost.dry + (1 - G.dryMul));
    if (w.f > SH.fogF && !w.heat) {
      const c = growthOn(climF(s, s.clock.day), false);
      if (c > g) row.lost.fog = round3(row.lost.fog + (c - g) / c);
    }
  }
  const [b0] = P.beeWindow;
  if (!row.set && row.progress >= b0) {
    row.beeDays++;
    if (w.f < P.bees.f) row.beeGood++;
  }
  if (!row.set && row.progress >= P.fruitSetAt) setFruit(s, row);
  if (!row.set) return;
  for (const c of row.fruit) {
    if (c.off == null || c.st !== "green" || row.progress < spec.dtm + c.off)
      continue;
    c.st = "prime";
    c.age = 0;
    c.rd = s.clock.day + 1;
    if (c.off === 0) row.midDay = c.rd;
    const first = row.ripeDay == null;
    if (first) {
      row.ripeDay = s.clock.day + 1;
      const R = repOf(s, row);
      if (R) R.ripeDay = row.ripeDay;
    }
    ctx.emit({
      type: "patch/ripe",
      row: r,
      first,
      weekend: isWeekend(s.clock.day + 1),
      n: c.n,
    });
    if (first)
      ctx.emit({
        type: "toast",
        text: fill(
          isWeekend(s.clock.day + 1)
            ? LINES.toast.ripeWeekend
            : LINES.toast.ripe,
          { row: r + 1, Variety: vname(row.variety) },
        ),
        cls: "good",
        icon: "pumpkin",
      });
    maybeShiny(s, ctx, r, row, c);
  }
}

// Prime ages 1/day (1.5 on heat-wave days; prime life x0.7 with mildew), soft fruit rots after its soft days.
export function ageRow(s: State, row: PatchRow, rate = 1) {
  const heat = s.weather.heat && rate === 1 ? P.aging.heat : 1;
  for (const c of row.fruit) {
    if (c.st === "prime") {
      c.age += (rate * heat) / (row.mildew > 0 ? P.aging.mildewLife : 1);
      if (c.age >= cohortL(c) - 1e-9) {
        c.st = "soft";
        c.sa = 0;
        softened(s, row, c);
      }
    } else if (c.st === "soft") {
      c.sa += rate;
      if (c.sa >= (specOf(c.v)?.soft ?? 0) - 1e-9) {
        rotted(s, row, c);
        c.n = 0;
      }
    }
  }
}
function softened(s: State, row: PatchRow, c: { n: number }) {
  const R = repOf(s, row);
  if (!R) return;
  R.soft += c.n;
  R.softDaySum += c.n * s.clock.day;
  octOf(s, s.clock.day, (o) => {
    o.soft += c.n;
  });
}
function rotted(s: State, row: PatchRow, c: { n: number; v: string }) {
  row.rot.push({ n: c.n, d: s.clock.day, v: c.v });
  const R = repOf(s, row);
  if (R) R.rotten += c.n;
  else s.patch.report.barn.rotten += c.n;
}

// After fruit set a sick vine drops green fruit in proportion to the health it loses (youngest cohorts first).
// [A] exported: Pamela grazing a planted row (years 2+) hurts it this way (cause 'goat').
export function hurt(
  s: State,
  row: PatchRow,
  dh: number,
  cause: keyof PatchReportRowLost,
) {
  if (dh <= 0) return;
  const h0 = row.health,
    h1 = Math.max(P.health.floor, h0 - dh);
  row.health = round3(h1);
  const R = repOf(s, row);
  if (!row.set) {
    if (R) R.lost[cause] += yieldOf(row.variety) * (h0 - h1);
    return;
  }
  const green = row.fruit.filter((c) => c.off != null && c.st === "green");
  const n = sum(green.map((c) => c.n));
  if (!n || h0 <= 0) return;
  row.drop += (n * (h0 - h1)) / h0;
  if (R) R.lost[cause] += (n * (h0 - h1)) / h0;
  let k = Math.floor(row.drop);
  row.drop -= k;
  for (const c of green.sort((a, b) => (b.off ?? 0) - (a.off ?? 0))) {
    const t = Math.min(c.n, k);
    c.n -= t;
    k -= t;
    if (!k) break;
  }
}
