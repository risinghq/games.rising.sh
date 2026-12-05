// Stock helpers the season and the UI call: prime fruit, taking, restocking, cutting to the barn, fads and shinies at the stand.
import { T } from "../tuning.js";
import { weekends } from "../calendar.js";
import { entries } from "../util.js";
import type { State, Ctx } from "../types.js";
import type { PatchBarnLot } from "../state.js";
import { barnFree, barnSummary } from "./barn.js";
import { P, VARIETIES, specOf, yieldOf } from "./ctx.js";
import { octOf, octSale, repOf, soldFrom } from "./report.js";
import { displayVariety, refresh, rowsOf } from "./rows.js";
import { shinyEnd } from "./shinies.js";

// ------------------------------------------------------------ cross-slice helpers (season.js)
/** Prime fruit in a row, of one variety or all. @returns {number} */
export function primeStock(s: State, r: number, variety?: string | null) {
  const row = rowsOf(s)[r];
  if (!row) return 0;
  return variety ? row.by[variety]?.prime || 0 : row.stock.prime;
}
/** Fullness of a row = prime stock / yield of its variety, capped at 1 (§4 "the field is the store"). @returns {number} 0..1 */
export function fullness(s: State, r: number) {
  const row = rowsOf(s)[r],
    v = displayVariety(row);
  if (!row || !v) return 0;
  return Math.min(1, row.stock.prime / yieldOf(v));
}
/** Pumpkins the renderer draws for a stock count: round(slots x stock / yield) (16 slots large, 28 mini). */
export function displayCount(v: string | null, n: number) {
  if (!v || n <= 0) return 0;
  const slots = specOf(v)?.large ? P.display.large : P.display.mini;
  return Math.min(slots, Math.max(1, Math.round((slots * n) / yieldOf(v))));
}
/**
 * Take fruit out of a row (a family picks, a sale, a goat). Oldest prime fruit first, so good sales mean less waste.
 * @param {object} s state  @param {number} r row  @param {string|null} variety  (null: any)  @param {number} n
 * @param {{ soft?: boolean, out?: object }} [opts] soft: take soft fruit instead (half price); out receives { trucked }
 * @returns {number} how many were taken (may be fewer than n)
 */
export function take(
  s: State,
  r: number,
  variety: string | null,
  n: number,
  { soft = false, out }: { soft?: boolean; out?: { trucked: number } } = {},
) {
  const row = rowsOf(s)[r];
  if (!row || !(n > 0)) {
    if (out) out.trucked = 0;
    return 0;
  }
  const st = soft ? "soft" : "prime";
  const cs = row.fruit
    .filter((c) => c.st === st && c.n > 0 && (!variety || c.v === variety))
    .sort((a, b) => (soft ? b.sa - a.sa : b.age - a.age));
  let got = 0,
    tr = 0;
  for (const c of cs) {
    const k = Math.min(c.n, n - got);
    c.n -= k;
    got += k;
    if (c.tr) tr += k;
    if (!soft) soldFrom(s, c.o ?? r, k);
    if (got >= n) break;
  }
  if (!got) {
    if (out) out.trucked = 0;
    return 0;
  }
  refresh(s, row);
  const R = repOf(s, row);
  if (R) {
    if (soft) R.soldSoft += got;
    else R.sold += got;
    R.truckedSold += tr;
    if (
      !soft &&
      !row.stock.prime &&
      R.soldOutDay == null &&
      s.clock.phase === "october"
    )
      R.soldOutDay = s.clock.day;
  }
  octSale(s, variety || displayVariety(row), got);
  if (row.shiny && !row.stock.prime) {
    shinyEnd(s, row.shiny.id, "grabbed");
    row.shiny = null;
  }
  if (out) out.trucked = tr;
  return got;
}
/** Rows holding prime fruit of a variety (or any), front row first. @returns {number[]} */
export function rowsWithPrime(s: State, variety?: string | null) {
  return rowsOf(s)
    .map((_row, r) => r)
    .filter((r) => primeStock(s, r, variety) > 0);
}
/** Barn stock of a variety (or all): prime only unless { soft: true }. @returns {number} */
export function barnStock(
  s: State,
  variety?: string | null | undefined,
  { soft = false }: { soft?: boolean } = {},
) {
  return s.patch.barnLots
    .filter((l) => (!variety || l.v === variety) && (soft || l.st === "prime"))
    .reduce((a, l) => a + l.n, 0);
}
/** Take prime fruit straight out of the barn ("Fetch from barn"), oldest first. @returns {number} taken */
export function barnTake(s: State, variety: string | null, n: number) {
  let got = 0;
  for (const l of s.patch.barnLots
    .filter((x) => x.st === "prime" && (!variety || x.v === variety))
    .sort((a, b) => b.age - a.age)) {
    const k = Math.min(l.n, n - got);
    l.n -= k;
    got += k;
    soldFrom(s, l.o, k);
    if (got >= n) break;
  }
  s.patch.report.barn.out += got;
  octSale(s, variety || "classic", got);
  barnSummary(s);
  return got;
}
/**
 * Restock a row from the barn (barn -> row), up to the row's yield. Oldest prime lots first; prefers the given variety,
 * then the row's own variety, then anything. The fruit keeps its age (barn days count at 0.35).
 * @param {{ variety?: string }} [opts] @returns {number} how many moved
 */
export function restockRow(
  s: State,
  r: number,
  n = P.barn.restockN,
  { variety }: { variety?: string } = {},
) {
  const row = rowsOf(s)[r];
  if (!row?.open || !(n > 0)) return 0;
  const lots = s.patch.barnLots.filter((l) => l.st === "prime" && l.n > 0);
  const want = variety || displayVariety(row);
  const order = (l: PatchBarnLot) =>
    l.v === want
      ? 0
      : want && specOf(l.v)?.large !== specOf(want)?.large
        ? 2
        : 1;
  lots.sort((a, b) => order(a) - order(b) || b.age - a.age);
  if (variety)
    for (let i = lots.length - 1; i >= 0; i--)
      if (lots[i]?.v !== variety) lots.splice(i, 1);
  const cap = Math.max(0, yieldOf(want || lots[0]?.v) - row.stock.prime);
  let moved = 0;
  for (const l of lots) {
    const k = Math.min(l.n, n - moved, cap - moved);
    if (k <= 0) break;
    l.n -= k;
    moved += k;
    const same = row.fruit.find(
      (c) =>
        c.off == null &&
        c.v === l.v &&
        c.st === "prime" &&
        c.tr === l.tr &&
        c.o === l.o &&
        Math.abs(c.age - l.age) < 0.5,
    );
    if (same) same.n += k;
    else
      row.fruit.push({
        v: l.v,
        n: k,
        off: null,
        st: "prime",
        age: l.age,
        sa: 0,
        tr: l.tr,
        o: l.o,
      });
    if (!row.variety) row.variety = l.v;
  }
  if (!moved) return 0;
  barnSummary(s);
  refresh(s, row);
  const R = repOf(s, row);
  if (R) R.restocked += moved;
  s.patch.report.barn.out += moved;
  return moved;
}
/** Cut a row's prime fruit to the barn, oldest first, up to n and the barn's capacity. @returns {number} how many moved */
export function cutToBarn(s: State, r: number | undefined, n = Infinity) {
  const row = r === undefined ? undefined : rowsOf(s)[r];
  if (!row) return 0;
  // a shiny stays in the field: you cut everything but the sparkly one
  let free = Math.min(barnFree(s), row.stock.prime - (row.shiny ? 1 : 0), n),
    moved = 0;
  for (const c of row.fruit
    .filter((x) => x.st === "prime")
    .sort((a, b) => b.age - a.age)) {
    const k = Math.min(c.n, free);
    if (k <= 0) break;
    c.n -= k;
    free -= k;
    moved += k;
    const o = c.o ?? r,
      lot = s.patch.barnLots.find(
        (l) =>
          l.v === c.v &&
          l.st === "prime" &&
          l.tr === c.tr &&
          l.o === o &&
          Math.abs(l.age - c.age) < 0.5,
      );
    if (lot) lot.n += k;
    else
      s.patch.barnLots.push({
        v: c.v,
        n: k,
        age: c.age,
        st: "prime",
        sa: 0,
        tr: c.tr,
        o,
      });
  }
  if (!moved) return 0;
  barnSummary(s);
  refresh(s, row);
  const R = repOf(s, row);
  if (R) R.cut += moved;
  s.patch.report.barn.cut += moved;
  return moved;
}
/** Recompute every row's stock and stage (after a test or another slice edits cohorts directly). */
export function refreshRows(s: State) {
  for (const row of rowsOf(s)) refresh(s, row);
  barnSummary(s);
}
/** Distinct varieties with prime fruit anywhere in the field. @returns {string[]} */
export function varietiesInPrime(s: State) {
  const out = new Set<string>();
  for (const row of rowsOf(s))
    for (const [v, b] of entries(row.by)) if (b.prime > 0) out.add(v);
  return VARIETIES.filter((v) => out.has(v));
}
/** Share of a row's prime fruit that was trucked in (season rolls "noticed" with it). @returns {number} 0..1 */
export function truckedShare(s: State, r: number) {
  const row = rowsOf(s)[r];
  if (!row?.stock.prime) return 0;
  return (
    row.fruit
      .filter((c) => c.st === "prime" && c.tr)
      .reduce((a, c) => a + c.n, 0) / row.stock.prime
  );
}
/** First impression (§4): row 1 under 30% full, or still green, when the gate opens. */
export function firstImpressionBad(s: State) {
  const row = rowsOf(s)[0];
  return !row?.stock.prime || fullness(s, 0) < P.fullness.firstImpression;
}
/** Variety bonus (§4): +3 satisfaction per distinct prime variety beyond the first, up to +9. */
export function varietyBonus(s: State) {
  return Math.min(
    P.fullness.varietyMax,
    P.fullness.varietySat * Math.max(0, varietiesInPrime(s).length - 1),
  );
}
/** Record wants nobody could meet (for the row report cards: "Kids wanted 212 more minis"). */
export function noteUnmet(s: State, variety: string | null, n = 1) {
  if (!variety) return;
  const u = s.patch.report.unmet;
  u[variety] = (u[variety] ?? 0) + n;
  if (s.clock.phase === "october")
    octOf(
      s,
      s.clock.day,
      (o) => {
        o[specOf(variety)?.large === false ? "missSmall" : "missBig"] += n;
      },
      true,
    );
}
/** Take honey jars off the stand shelf (season sells them at $10). @returns {number} taken */
export function honeyTake(s: State, n = 1) {
  const k = Math.max(0, Math.min(s.patch.honeyJars, Math.floor(n)));
  s.patch.honeyJars -= k;
  return k;
}
/** Fad multiplier for adult want weights (§7): held x1.8, fizzled x0.8, the surprise viral variety x1.5 from W2. */
export function fadMul(s: State, variety: string | null, day = s.clock.day) {
  const f = s.patch?.fad,
    F = T.species.fads;
  if (!f) return 1;
  if (variety === f.variety) return f.held ? F.hold : F.fizzle;
  if (
    variety === f.viral &&
    day >= (weekends()[F.viralWeekend - 1]?.sat ?? Infinity)
  )
    return F.viralMul;
  return 1;
}
/** Price tolerance bonus for a held fad (Premium costs no purchase chance for it). @returns {number} 0 or 0.25 */
export const fadTolerance = (s: State, variety: string | null) =>
  s.patch?.fad?.held && s.patch.fad.variety === variety
    ? T.species.fads.priceTolerance
    : 0;
/** The shiny sitting in a row, if any (season: a visiting kid grabs it 20% of visits). */
export const shinyAt = (s: State, r: number) => {
  const id = rowsOf(s)[r]?.shiny?.id;
  return id === undefined
    ? null
    : (s.patch.shinies.find((x) => x.id === id && x.state === "field") ?? null);
};
/** A visiting kid grabs the row's shiny (it sells as a normal pumpkin through take()). @returns {boolean} */
export function shinyGrab(s: State, ctx: Ctx, r: number) {
  const sh = shinyAt(s, r);
  if (!sh) return false;
  shinyEnd(s, sh.id, "grabbed");
  ctx?.emit({
    type: "patch/shiny",
    id: sh.id,
    row: r,
    kind: sh.kind,
    state: "grabbed",
  });
  return true;
}
