// The barn (design §4): capacity, lots and the daily summary.
import { has } from "../economy.js";
import type { State } from "../types.js";
import { P, specOf } from "./ctx.js";

// ------------------------------------------------------------ the barn (§4)
export const barnCap = (s: State) =>
  has(s, "loft") ? P.barn.loft : P.barn.cap;
const barnTotal = (s: State) => s.patch.barnLots.reduce((a, l) => a + l.n, 0);
export const barnFree = (s: State) => Math.max(0, barnCap(s) - barnTotal(s));
export function barnSummary(s: State) {
  const b: Record<string, number> = {};
  s.patch.barnLots = s.patch.barnLots.filter((l) => l.n > 0);
  for (const l of s.patch.barnLots) b[l.v] = (b[l.v] ?? 0) + l.n;
  s.patch.barn = b;
}
export function barnDay(s: State) {
  const k = P.aging.barn;
  for (const l of s.patch.barnLots) {
    if (l.st === "prime") {
      l.age += k;
      if (l.age >= (specOf(l.v)?.prime ?? 0) - 1e-9) {
        l.st = "soft";
        l.sa = 0;
        s.patch.report.barn.soft += l.n;
      }
    } else if (l.st === "soft") {
      l.sa += k;
      if (l.sa >= (specOf(l.v)?.soft ?? 0) - 1e-9) {
        s.patch.report.barn.rotten += l.n;
        l.n = 0;
      }
    }
  }
  barnSummary(s);
}
