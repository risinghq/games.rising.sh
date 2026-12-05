// Rituals: exactly one is real, from a hash.
import { daysFromFull, moonPhase } from "../calendar.js";
import { round3, hash32 } from "../util.js";
import type { State } from "../types.js";
import type { GiantPlant } from "../state.js";
import { EFFECTS, GT, RITUALS, type Effect, type Fruiting } from "./ctx.js";
import { hasFruit } from "./plants.js";

// ------------------------------------------------------------ rituals (exactly one is real, from a hash of the seed)
export function secretOf(s: State) {
  const h = hash32(s.seed, "ritual");
  return {
    ritual: RITUALS[h % RITUALS.length] ?? "talk",
    effect: EFFECTS[(h >>> 8) % 3] ?? "growth",
  };
}
export const weekOf = (p: Fruiting, d: number) =>
  Math.floor((d - p.setDay) / 7);
// "Kept" so far: talk in >= 80% of weeks since set; hat worn at pollination; set within 1 day of full; radio on >= 80%
// of days since set; the estimate kept from the Crier.
export function ritualKept(s: State, p: GiantPlant, r: string | undefined) {
  const g = s.giant,
    R = GT.rituals;
  switch (r) {
    case "talk": {
      if (!hasFruit(p)) return false;
      const n = Math.max(1, weekOf(p, s.clock.day));
      let k = 0;
      for (let w = 0; w < n; w++) if (g.talks[w]) k++;
      return k / n >= R.weeks;
    }
    case "hat":
      return !!p.hat;
    case "moon":
      return p.moon != null && p.moon <= R.moonWindow;
    case "radio":
      return p.days.set > 0 && p.days.radio / p.days.set >= R.radioDays;
    case "secret":
      return !g.crier?.told;
  }
  return false;
}
export const ritualsKept = (s: State, p: GiantPlant = s.giant) =>
  Object.fromEntries(RITUALS.map((r) => [r, ritualKept(s, p, r)]));
export function secretMul(s: State, p: GiantPlant, effect: Effect) {
  const sec = secretOf(s);
  return sec.effect === effect && ritualKept(s, p, sec.ritual)
    ? GT.secret[effect]
    : 1;
}
const moonOffset = (s: State) => hash32(s.seed, s.clock.year, "moon") % 30;
export function moonInfo(s: State, d = s.clock.day) {
  const off = moonOffset(s),
    from = daysFromFull(d, off);
  return {
    phase: round3(moonPhase(d, off)),
    fromFull: Math.round(from * 10) / 10,
    full: from <= GT.rituals.moonWindow,
  };
}
