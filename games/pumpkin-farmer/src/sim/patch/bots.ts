// Bots: the attention models (design §14).
import { isWeekend, EVE } from "../calendar.js";
import { hired, canAfford } from "../economy.js";
import { isActive } from "../events.js";
import type { State, Ctx, Policy, Action } from "../types.js";
import { barnFree } from "./barn.js";
import { crateDemand } from "./crates.js";
import { D, P, grows, specOf, u01 } from "./ctx.js";
import { walkOctober } from "./forecast.js";
import { honeyPinDue } from "./honeyLesson.js";
import { isPlanned, y1 } from "./lessonState.js";
import { botBugs } from "./pests.js";
import { gransPlan, unlocked, unlockedVarieties } from "./planting.js";
import { ghost } from "./projection.js";
import { displayVariety, planted, plantedRows, rowsOf } from "./rows.js";
import { barnStock, cutToBarn, fullness } from "./stock.js";
import { SPANS, targetDay } from "./table.js";
import { waterBill } from "./water.js";

// ------------------------------------------------------------ bots (design §14)
// balanced: Gran's waves in year 1, then waves fitted to the forecast bar with a diversified mix; waters at M < 0.35,
// squishes every cluster, milks mildew, cuts ripe fruit before it softens, restocks on weekdays, collects honey.
// novice: random dates in the window, waters late (M < 0.25) and 70% of the time, squishes half the clusters.
export function botPlan(s: State, P_: Policy): Action[] {
  const y = s.clock.year,
    acts: Action[] = [];
  let cash = s.cash;
  const afford = (v: string, day: number) => {
    const seed = specOf(v)?.seed ?? 0;
    if (day <= s.clock.day && cash < seed) return false;
    cash -= day > s.clock.day ? 0 : seed;
    return true;
  };
  // [B] the Planting Table's players (policy.table): the novice taps a random weekend span and variety, chips fills October's
  // crates greedily, careless puts every row on W1. One row a look, on the day the Table snaps to (targetDay).
  if (P_.table) return tablePlan(s, P_.table, afford);
  // a fixed plan (balance sweeps): [[row, variety, 'Mon D'], ...] in year 1, then the balanced bot's own plan; [B] or every
  // year (everyYear: the Y2-3 sweeps; a variety not yet unlocked is a Classic)
  if (Array.isArray(P_.plan) && (y === 1 || P_.everyYear)) {
    for (const [r, v, date] of P_.plan) {
      const row = rowsOf(s)[r];
      if (row?.open && !planted(row) && !row.plan)
        acts.push({
          type: "patch/plant",
          row: r,
          variety: unlocked(s, v) ? v : "classic",
          day: Math.max(s.clock.day, D(date)),
          early: true,
        });
    }
    return acts;
  }
  // 'gran' plans are Gran's waves in year 1 and Gran's waves fitted to the forecast bar after; 'gransUsual' never adapts
  if (y === 1 || P_.plan === "gransUsual")
    return gransPlan(s).length ? [{ type: "patch/gran" }] : [];
  // later years: a mix by row, and dates fitted so each row's ghost peaks on its target weekend (searched every few days)
  if (s.clock.day % 4) return acts;
  const mix = P_.mix || botMix(s);
  const targets = (
    P_.targets || [
      "Oct 4",
      "Oct 9",
      "Oct 13",
      "Oct 17",
      "Oct 21",
      "Oct 24",
      "Oct 11",
    ]
  ).map(D);
  rowsOf(s).forEach((row, r) => {
    if (!row.open || planted(row) || row.plan) return;
    const v = mix[r] || "classic";
    let best = null,
      bd = Infinity;
    for (
      let day = Math.max(s.clock.day, D("May 25"));
      day <= D("Jul 10");
      day += 1
    ) {
      const g = ghost(s, v, day);
      if (!g || g.mid == null) continue;
      const dd = Math.abs(
        g.mid - (v === "blue" ? D("Oct 6") : (targets[r] ?? 0)),
      );
      if (dd < bd) {
        bd = dd;
        best = day;
      }
    }
    if (best != null && afford(v, best))
      acts.push({
        type: "patch/plant",
        row: r,
        variety: v,
        day: best,
        early: true,
      });
  });
  return acts;
}
// [B] One row of a plan made on the Table: random (the novice: Classics three times in four in year 1, any unlocked variety
// after), careless (Classics on W1, every row) or chips (the variety and span that add the most to October, less the seed).
function tablePlan(
  s: State,
  mode: NonNullable<Policy["table"]>,
  afford: (v: string, day: number) => boolean,
): Action[] {
  const y = s.clock.year,
    r = rowsOf(s).findIndex((row) => row.open && !isPlanned(row));
  if (r < 0) return [];
  let v = "classic",
    span: [number, number] = [0, 0];
  if (mode === "random") {
    const vs =
      y === 1
        ? ["classic", "classic", "classic", "mini"]
        : unlockedVarieties(s);
    v = vs[Math.floor(u01(s.seed, y, r, "tv") * vs.length)] ?? "classic";
    span = SPANS[Math.floor(u01(s.seed, y, r, "ts") * SPANS.length)] ?? [0, 0];
  } else if (mode === "chips") {
    const chip = bestChip(s, r);
    if (chip) ({ v, span } = chip);
  }
  const day = targetDay(s, v, span);
  return afford(v, day)
    ? [{ type: "patch/plant", row: r, variety: v, day }]
    : [];
}
/** The chips player's pick for row r: every variety and span on the Table, the one October's crates gain most from. */
export function bestChip(s: State, r: number) {
  let best: { v: string; span: [number, number]; val: number } | null = null;
  for (const v of y1(s) ? ["classic", "mini"] : unlockedVarieties(s))
    for (const span of SPANS) {
      const proj = ghost(s, v, targetDay(s, v, span)),
        W = walkOctober(s, { row: r, proj }, crateDemand(s));
      const val = W.val - (specOf(v)?.seed ?? 0);
      if (!best || val > best.val) best = { v, span, val };
    }
  return best;
}
// A diversified field in demand order (Classic, then the "weird ones", then the showpieces), minis second from the front;
// a confident fad gets a row of its own if the mix lacks one.
function botMix(s: State) {
  const vs = new Set(unlockedVarieties(s)),
    f = s.patch.fad,
    n = rowsOf(s).filter((row) => row.open).length;
  const mix = [
    "classic",
    "mini",
    "warty",
    "white",
    "blue",
    "cinderella",
    "classic",
  ].filter((v) => vs.has(v));
  while (mix.length < P.rows) mix.push(mix.length % 3 ? "classic" : "mini");
  if (
    f &&
    f.confidence >= 0.7 &&
    vs.has(f.variety) &&
    !mix.slice(0, n).includes(f.variety)
  )
    mix.splice(2, 0, f.variety);
  return mix;
}
export function botCare(s: State, P_: Policy) {
  const acts: Action[] = [],
    d = s.clock.day,
    y = s.clock.year;
  const roll = (k: string, p: number) => u01(s.seed, y, d, k) < p;
  // [B] waterAfterSlip (balance only): ignores the ring until the crates first slip, then waters like anyone (rulings: the cliff
  // is visible, and a player who answers the first slip recovers)
  const waits =
    P_.waterAfterSlip && !(s.patch.shelfLast?.slip || []).some((x) => x >= 0);
  if (
    grows(s) &&
    s.unlocks.patchWater &&
    plantedRows(s) &&
    !waits &&
    s.patch.moisture < (P_.waterBelow ?? 0.35) &&
    roll("w", P_.reliability ?? 1) &&
    canAfford(s, waterBill(s))
  )
    acts.push({ type: "patch/water" });
  rowsOf(s).forEach((row, r) => {
    if (row.bugs > 0 && !(P_.delegate && hired(s, "ladybug")))
      acts.push(...botBugs(s, P_, r, row)); // [E]
    if (
      P_.name === "balanced" &&
      row.mildew >= P.mildew.start &&
      canAfford(s, P.mildew.spray + 50)
    )
      acts.push({ type: "patch/milk", row: r });
  });
  if (honeyPinDue(s)) acts.push({ type: "patch/honey" }); // [B] the lesson's jars; from year 2, once a week (rulings R4)
  if (isActive(s, "swarm") && P_.name === "balanced")
    acts.push({ type: "events/tap", id: "swarm" });
  if (s.patch.volunteer?.state === "ripe")
    acts.push({ type: "patch/volunteer" });
  // a shiny is spotted by whoever walks the rows: the Operator taps it too (Bea keeps the barn, not the delights)
  if (P_.name === "balanced")
    for (const sh of s.patch.shinies)
      if (sh.state === "field")
        acts.push({ type: "patch/shinyTap", id: sh.id });
  if (P_.name === "balanced" && !(P_.delegate && hired(s, "bea"))) {
    // the Operator leaves the barn to Bea
    // The barn: on days the stand is quiet, cut only the fruit that would go soft before the next selling day (oldest
    // first, so the rest of the row stays on display), and on the eve of a weekend restock the emptiest rows, front rows
    // first, from what the barn holds. Actions are planned up front, so the bot keeps its own count of space and stock.
    let stock = barnStock(s);
    if (d >= D(P.barn.cutFrom) && !isWeekend(d) && (s.unlocks.barn || y > 1)) {
      for (const c of softCuts(s)) {
        acts.push({ type: "patch/cut", row: c.row, n: c.n });
        stock += c.n;
      }
    }
    if (s.clock.phase === "october" && !isWeekend(d) && isWeekend(d + 1)) {
      const order = rowsOf(s)
        .map((_row, r) => r)
        .filter((r) => {
          const row = rowsOf(s)[r];
          return row?.open && displayVariety(row);
        })
        .sort(
          (a, b) =>
            fullness(s, a) -
            (a < 2 ? 0.25 : 0) -
            (fullness(s, b) - (b < 2 ? 0.25 : 0)),
        );
      for (const r of order) {
        if (stock <= 0) break;
        if (fullness(s, r) < 0.5) {
          acts.push({ type: "patch/restock", row: r });
          stock -= P.barn.restockN;
        }
      }
    }
  }
  return acts;
}
export const nextSaleDay = (d: number) => {
  for (let t = d + 1; t <= EVE; t++) if (isWeekend(t)) return t;
  return EVE;
};
/** The next selling day after d (a weekend day; the eve of the weigh-off at the latest). */
export const nextSale = nextSaleDay;
/**
 * The barn routine: prime fruit that would go soft before the next selling day, oldest first, as [{ row, n }] that fit
 * in the barn (the shiny stays in the field). The balanced bot cuts these on quiet days; Bea, once hired, does it nightly.
 */
export function softCuts(s: State, d = s.clock.day) {
  const wait = nextSaleDay(d) - d,
    out: { row: number; n: number }[] = [];
  let free = barnFree(s);
  rowsOf(s).forEach((row, r) => {
    if (!row.stock.prime || free <= 0) return;
    const k = row.mildew > 0 ? 1 / P.aging.mildewLife : 1;
    let n = 0;
    for (const c of row.fruit)
      if (
        c.st === "prime" &&
        c.age + wait * k >= (specOf(c.v)?.prime ?? 0) - 1e-9
      )
        n += c.n;
    n = Math.min(n, free, row.stock.prime - (row.shiny ? 1 : 0));
    if (n > 0) {
      out.push({ row: r, n });
      free -= n;
    }
  });
  return out;
}
// Bea the farmhand (hire) keeps the barn routine for you: every night from Sep 1 she cuts what would go soft before it
// can sell (design §9 automation curve: the chores you can buy back). A player who already does it gains little.
export function beaCuts(s: State, ctx: Ctx) {
  if (!hired(s, "bea") || s.clock.day < D(P.barn.cutFrom) || s.clock.day >= EVE)
    return;
  for (const c of softCuts(s)) {
    const n = cutToBarn(s, c.row, c.n);
    if (n) ctx.emit({ type: "patch/cut", row: c.row, n, by: "bea" });
  }
}
