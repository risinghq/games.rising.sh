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
export type MovingPick = { f: number; sd: number };
const isMovingPick = (o: unknown): o is MovingPick =>
  typeof o === "object" && o !== null && "sd" in o;
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export function consequence(
  s: State,
  choice: string,
  option: string | MovingPick | GiantPlant | null,
): string {
  const y1 = s.clock.year === 1,
    M = CL.moving;
  switch (choice) {
    case "moving": {
      if (!isMovingPick(option)) return "";
      const odds = rootOdds(option.f, option.sd)
        .filter(([, p]) => p > 0.01)
        .sort((x, y) => y[1] - x[1]);
      const say = (days: number) => own(M.days, String(days)) ?? "";
      const first = odds[0],
        second = odds[1];
      if (!first) return "";
      if (option.sd <= 0 || first[1] >= 0.97 || !second)
        return cap(say(first[0]));
      const [a, b] = [first[0], second[0]].sort((x, y) => x - y);
      if (a === undefined || b === undefined) return "";
      const top =
        first[1] >= GT.moving.likely
          ? fill(M.likely, { a: say(first[0]) })
          : a > 1
            ? fill(M.range, { a, b })
            : fill(M.either, { a: say(a), b: own(M.short, String(b)) ?? "" });
      return cap(top);
    }
    case "feed": {
      if (option !== "kelp") return CL.feed.none;
      const F = GT.feed.kelp,
        left = Math.max(0, WEIGHOFF - s.clock.day);
      return fill(CL.feed.kelp, {
        cost: F.cost,
        total: Math.round((F.cost * left) / 10) * 10,
        pct: pct(F.mul * (1 + GT.kelpDensity) - 1),
      }); // bigger, and kelp makes them heavy
    }
    case "shade":
      return option === "on"
        ? fill(CL.shade.on, {
            pct: pct(1 - GT.shade.upFog),
            clear: pct(1 - GT.shade.upGrowth),
          })
        : CL.shade.off;
    case "dial": {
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
    case "soak":
      return CL.soak.sub;
    case "crier":
      return (option === "tell" ? CL.crier.tell : CL.crier.secret)[1] ?? "";
    case "cull":
      return (
        (typeof option === "string" ? cullLabel(option)?.[1] : undefined) ?? ""
      );
    case "dawn": {
      const D2 = CL.dawn,
        f = s.weather.f,
        n = beesOut(f),
        tm = s.weather.forecast?.[0];
      if (option === "wait") {
        if (!tm) return D2.lastSub;
        return fill(y1 ? D2.waitSub : D2.waitOdds, {
          word: fogWord(tm.f),
          pct: Math.round(tm.f * 100),
        });
      }
      const p10 = (x: number) => Math.round(x * 10);
      if (option === "open") {
        if (!y1)
          return fill(D2.beesOdds, { n, p: p10(setChanceOf(f, "open")) });
        return fill(
          n >= GT.set.beesShown[0]
            ? D2.beesSub.many
            : n === 1
              ? D2.beesSub.one
              : D2.beesSub.some,
          { n },
        );
      }
      if (option === "cross")
        return fill(D2.crossOdds, { p: p10(GT.set.paws) });
      return y1 ? D2.pawsSub : fill(D2.pawsOdds, { p: p10(GT.set.paws) });
    }
    case "tape": {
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
  }
  return "";
}
