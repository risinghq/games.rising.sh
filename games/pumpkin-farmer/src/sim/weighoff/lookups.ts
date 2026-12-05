// Helpers the UI and render read: the current step, entries, judges, standings.
import { own } from "../util.js";
import * as giant from "../giant.js";
import type { State } from "../types.js";
import type { Standing, WeighoffEntry, WeighoffStep } from "../state.js";
import { WO, isWeighed, wordsOf, type Weighed } from "./ctx.js";

// ------------------------------------------------------------ helpers the UI and render read
export const current = (s: State): WeighoffStep | null =>
  s.weighoff.steps[s.weighoff.i] ?? null;
export const entryOf = (s: State, id: string | undefined) =>
  s.weighoff.entries.find((e) => e.id === id) ?? null;
export const plantOfEntry = (s: State, e: WeighoffEntry | null) =>
  e?.you ? giant.plantOf(s, e.plot) : null;
// The id of the day's physically heaviest pumpkin (DQ'd or not, the gag aside), known before anything is weighed: the
// rivals' weights are rolled when the field is drawn and yours is the giant's true weight. The UI's spectator uses it.
export function heaviestId(s: State) {
  let best: string | null = null,
    bw = 0;
  for (const e of s.weighoff.entries) {
    if (e.gag) continue;
    const p = plantOfEntry(s, e);
    const w = e.you
      ? p
        ? giant.trueWeight(s, p)
        : 0
      : (own(s.weighoff.rivals, e.id)?.W ?? 0);
    if (w > bw) {
      bw = w;
      best = e.id;
    }
  }
  return best;
}
// Judges for a year: Mayor (colour), Edna (tall), Sasha (even); from year 3 a guest takes one seat (Old Moss, the
// chaos judge, in odd years; Augustus Vance, the stem man, in even ones), rotating which seat.
export function judgesFor(year: number) {
  const J = ["mayor", "edna", "sasha"];
  if (year < WO.pretty.judges.guestFromYear) return J;
  const seat = ["sasha", "mayor", "edna"][
    (year - WO.pretty.judges.guestFromYear) % 3
  ];
  return J.map((j) => (j === seat ? (year % 2 ? "moss" : "vance") : j));
}
// Heaviest standings: valid entries (weighed, not DQ, not exhibition, not the gag) by weight.
export const rankOf = (entries: WeighoffEntry[]): Weighed[] =>
  entries
    .filter(
      (e): e is Weighed => isWeighed(e) && !e.dq && !e.exhibition && !e.gag,
    )
    .sort((a, b) => b.W - a.W);
export const places = (s: State): Standing[] =>
  rankOf(s.weighoff.entries).map((e, i) => ({
    id: e.id,
    place: i + 1,
    W: e.W,
  }));
// "nine hundred and... something" (the Weighmaster reads the chart)
export function chartWords(E: number) {
  const th = Math.floor(E / 1000),
    h = Math.floor((E % 1000) / 100);
  const parts: string[] = [];
  if (th) parts.push(`${wordsOf(th)} thousand`);
  if (h) parts.push(`${wordsOf(h)} hundred`);
  return parts.join(" ") || "not very much";
}
