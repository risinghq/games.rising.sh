// Helpers other tracks read: bramble, price cut, the Almanac, bots.
import { MISCHIEF_LINES as ML } from "../lines-mischief.js";
import type { State, Card, Policy } from "../types.js";
import type { WeatherForecast } from "../state.js";
import { M, PM, bugsOf } from "./ctx.js";

export const ML_LUMPS = 18; // render/patch.js BRAM: a bramble row's lumps

// ------------------------------------------------------------ helpers other tracks read
// lumps of bramble row r Pamela has eaten (render/patch.js hides them, east end first)
export const brambleGrazed = (s: State, r: number) =>
  Math.min(
    ML_LUMPS,
    (s?.mischief?.pamela?.goatDays?.[r] || 0) * PM.lumpsPerDay,
  );
// dollars off bramble row r's shop price (economy.js priceOf; the winter shop says "Pamela cleared some")
export const priceCut = (s: State, r: string | number) =>
  Math.min(
    PM.discountCap,
    (s?.mischief?.pamela?.goatDays?.[r] || 0) * PM.discountPerDay,
  );
// The Almanac's "who to expect" (plan §6.2): a forecast day's weather word, and its visitor once met. f: the day's fog.
export function whoToExpect(
  s: State,
  d: WeatherForecast | { day: number; f: number; rain: number },
) {
  if (!s.unlocks.marlene || !d) return null;
  const F = ML.flags,
    met = (id: string) => !!s.mischief?.met?.[id];
  if (d.f >= M.seal.f || d.rain)
    return {
      id: "soup",
      word: F.soup.word,
      who: met("seal_haulout") ? F.soup.who : null,
    };
  // the days before it: what Marlene did (up to today), or what Hal forecasts (never the year's hidden weather)
  const fAt = (day: number) =>
    (day <= s.clock.day
      ? s.weather.days[day]?.f
      : s.weather.forecast?.find((x) => x.day === day)?.f) ?? 0;
  const prev = [1, 2, 3].map((k) => fAt(d.day - k));
  if (d.f < M.swarm.clearF && prev.every((f) => f >= M.swarm.sulkF))
    return {
      id: "bees",
      word: F.bees.word,
      who: met("swarm") ? F.bees.who : null,
    };
  if (d.f < PM.f)
    return {
      id: "out",
      word: F.out.word,
      who: met("pamela") ? F.out.who : null,
    };
  return null;
}
// How a bot answers a visitor's bubble (bots.js: P.pamela 'smart' | 'whistle' | 'graze', P.possum 'smart' | 'rest' | 'ask').
// Smart reads only what the bubble shows: the spot (a row or the giant means whistle), and whether the possum's row has bugs.
export function botChoice(card: Card, s: State, P: Policy): string | undefined {
  if (card.kind !== "mischief") return undefined;
  const k = card.data.kind;
  if (k === "pamela") {
    const p = P.pamela ?? "smart";
    if (p === "smart")
      return card.data.spot === "row" || card.data.spot === "giant"
        ? "whistle"
        : "graze"; // the title's spot
    return p;
  }
  if (k === "possum") {
    const p = P.possum ?? "smart",
      v = s.mischief?.visit;
    if (p === "smart")
      return v?.row != null && bugsOf(s, v.row) > 0 ? "rest" : "ask";
    return p;
  }
  return undefined;
}
