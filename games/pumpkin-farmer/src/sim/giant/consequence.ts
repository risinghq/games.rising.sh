// Consequence lines (plan §3.12).
import { WEIGHOFF } from "../calendar.js";
import { fill, own } from "../util.js";
import { CL } from "../lines-giant.js";
import { word as fogWord } from "../weather.js";
import type { State } from "../types.js";
import type { GiantPlant } from "../state.js";
import { beesOut, rootOdds, setChanceOf } from "./odds.js";
import { GC, GT } from "./ctx.js";
import { cWater, target } from "./model.js";
import { pace } from "./pace.js";

// ------------------------------------------------------------ [C] consequence lines (plan §3.12)
// consequence(s, choice, option) -> one plain line for a choice's option, computed from T so a retune can't make it lie.
// choice: 'moving' (option { f, sd }), 'feed', 'shade', 'dial', 'soak', 'dawn', 'cull', 'crier', 'tape' (the pace line).
// Year 1's dawn and cull say no odds (rulings R5): the bee count and the flavour are the stakes.
const pct = (x: number) => Math.round(Math.abs(x) * 100);
export const commas = (n: number) =>
  String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const FRACTIONS: [number, string][] = [
  [2, "a half"],
  [3, "a third"],
  [4, "a quarter"],
  [5, "a fifth"],
  [10, "a tenth"],
  [20, "a twentieth"],
];
export function fraction(x: number) {
  const n = 1 / Math.max(1e-9, x),
    hit = FRACTIONS.find(([k]) => Math.abs(n - k) / k < 0.12);
  return hit ? hit[1] : `${pct(x)}%`;
}
const stressAt = (m: number) => {
  const st = GT.stress;
  return m < st.dry[0]
    ? st.dry[1]
    : m <= st.mid[0]
      ? st.mid[1]
      : st.mid[1] + st.wetSlope * (m - st.mid[0]);
};
const timesWord = (r: number) =>
  r >= 0.4 && r <= 0.6
    ? "half as often"
    : r >= 0.25 && r < 0.4
      ? "a third as often"
      : r >= 1.8 && r <= 2.2
        ? "twice as often"
        : r > 2.2
          ? `${Math.round(r)} times as often`
          : `${pct(r)}% as often`;
export const cullLabel = (choice: string) =>
  own(
    { safe: GC.safe, stump: GC.stump, round: GC.round, twins: GC.twinsC },
    choice,
  );
type MovingPick = { f: number; sd: number };
const isMovingPick = (o: unknown): o is MovingPick =>
  typeof o === "object" && o !== null && "sd" in o;
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
type Option = string | MovingPick | GiantPlant | null;
type Line = (s: State, option: Option) => string;

const sayDays = (days: number) => own(CL.moving.days, String(days)) ?? "";
function movingLine(option: Option) {
  if (!isMovingPick(option)) return "";
  const [first, second] = rootOdds(option.f, option.sd)
    .filter(([, p]) => p > 0.01)
    .sort((x, y) => y[1] - x[1]);
  if (!first) return "";
  if (option.sd <= 0 || first[1] >= 0.97 || !second)
    return cap(sayDays(first[0]));
  return cap(movingSpread(first, second));
}
// The two likeliest day counts, as "likely N", "N to M" or "either N or M".
function movingSpread(first: [number, number], second: [number, number]) {
  const M = CL.moving;
  if (first[1] >= GT.moving.likely)
    return fill(M.likely, { a: sayDays(first[0]) });
  const [a, b] = [first[0], second[0]].sort((x, y) => x - y);
  if (a === undefined || b === undefined) return "";
  return a > 1
    ? fill(M.range, { a, b })
    : fill(M.either, { a: sayDays(a), b: own(M.short, String(b)) ?? "" });
}

function feedLine(s: State, option: Option) {
  if (option !== "kelp") return CL.feed.none;
  const F = GT.feed.kelp,
    left = Math.max(0, WEIGHOFF - s.clock.day);
  return fill(CL.feed.kelp, {
    cost: F.cost,
    total: Math.round((F.cost * left) / 10) * 10,
    pct: pct(F.mul * (1 + GT.kelpDensity) - 1),
  }); // bigger, and kelp makes them heavy
}

function shadeLine(option: Option) {
  if (option !== "on") return CL.shade.off;
  return fill(CL.shade.on, {
    pct: pct(1 - GT.shade.upFog),
    clear: pct(1 - GT.shade.upGrowth),
  });
}

function dialLine(option: Option) {
  const g = (r: string) => cWater(target(r)),
    sN = stressAt(target("normal"));
  if (option === "light")
    return fill(CL.dial.light, {
      slow: pct(1 - g("light") / g("normal")),
      less: timesWord(stressAt(target("light")) / sN),
    });
  if (option === "heavy")
    return fill(CL.dial.heavy, {
      fast: pct(g("heavy") / g("normal") - 1),
      more: timesWord(stressAt(target("heavy")) / sN),
    });
  return CL.dial.normal;
}

const p10 = (x: number) => Math.round(x * 10);
function dawnLine(s: State, option: Option) {
  const D2 = CL.dawn,
    y1 = s.clock.year === 1;
  if (option === "wait") return dawnWait(s, y1);
  if (option === "open") return dawnOpen(s.weather.f, y1);
  if (option === "cross") return fill(D2.crossOdds, { p: p10(GT.set.paws) });
  return y1 ? D2.pawsSub : fill(D2.pawsOdds, { p: p10(GT.set.paws) });
}
function dawnWait(s: State, y1: boolean) {
  const D2 = CL.dawn,
    tm = s.weather.forecast?.[0];
  if (!tm) return D2.lastSub;
  return fill(y1 ? D2.waitSub : D2.waitOdds, {
    word: fogWord(tm.f),
    pct: Math.round(tm.f * 100),
  });
}
function dawnOpen(f: number, y1: boolean) {
  const D2 = CL.dawn,
    n = beesOut(f);
  if (!y1) return fill(D2.beesOdds, { n, p: p10(setChanceOf(f, "open")) });
  const sub =
    n >= GT.set.beesShown[0]
      ? D2.beesSub.many
      : n === 1
        ? D2.beesSub.one
        : D2.beesSub.some;
  return fill(sub, { n });
}

function tapeLine(s: State, option: Option) {
  const P = CL.pace,
    pc = pace(
      s,
      typeof option === "object" && option && !isMovingPick(option)
        ? option
        : s.giant,
    );
  if (!pc) return P.none;
  return [
    fill(P.line, { lb: commas(pc.lb), give: commas(pc.give) }),
    fill(P.vance, { v: commas(pc.vance) }),
  ].join(" ");
}

const LINES: Record<string, Line> = {
  moving: (_s, option) => movingLine(option),
  feed: feedLine,
  shade: (_s, option) => shadeLine(option),
  dial: (_s, option) => dialLine(option),
  soak: () => CL.soak.sub,
  dawn: dawnLine,
  cull: (_s, option) =>
    (typeof option === "string" ? cullLabel(option)?.[1] : undefined) ?? "",
  crier: (_s, option) =>
    (option === "tell" ? CL.crier.tell : CL.crier.secret)[1] ?? "",
  tape: tapeLine,
};
export function consequence(s: State, choice: string, option: Option): string {
  return own(LINES, choice)?.(s, option) ?? "";
}
