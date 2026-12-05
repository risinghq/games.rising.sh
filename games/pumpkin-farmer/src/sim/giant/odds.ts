// The odds the cards quote: how many bees come out, how likely the set, how fast she roots.
import { GT } from "./ctx.js";

// [C] The dawn (plan §3.12, rulings R5): the bees come out by the fog, and the card shows how many. Let the bees (open), your
// own paws (self; a cross or a sib in years 2+ is by paw too) or not today (wait). Year 1 says no odds: the bee count is the
// stakes. Years 2+ add the odds and the father (bees bring fresh blood, paws keep the line).
export const beesOut = (f: number) =>
  f < GT.set.beesOutF
    ? GT.set.beesShown[0]
    : Math.max(1, Math.round(GT.set.beesShown[0] * GT.set.beesShown[1]));
export const setChanceOf = (f: number, choice: string) =>
  choice === "open"
    ? f < GT.set.beesOutF
      ? GT.set.bees.clear
      : GT.set.bees.fog
    : GT.set.paws;

const normCdf = (z: number) => {
  const t = 1 / (1 + (0.3275911 * Math.abs(z)) / Math.SQRT2),
    e = Math.exp(-(z * z) / 2);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
      t +
      0.254829592) *
      t *
      e;
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
};
export function rootOdds(f: number, sd = 0) {
  const R = GT.moving.rootDays,
    out: [number, number][] = [];
  let below = 0;
  for (const [lim, days] of R) {
    const p =
      lim === Infinity ? 1 : sd > 0 ? normCdf((lim - f) / sd) : f < lim ? 1 : 0;
    out.push([days, Math.max(0, p - below)]);
    below = Math.max(below, p);
  }
  return out;
}
