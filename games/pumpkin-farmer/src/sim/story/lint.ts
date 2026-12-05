// The needs lint (plan §3.1): which beats name which needs.
import type { State } from "../types.js";

// ------------------------------------------------------------ [foundation] the needs lint (plan §3.1)
// mentions(text) -> the unlocks a line leans on: unlock flags, or 'beat:<id>' for a lesson that unlocks nothing. A delight,
// a poke or a Road title must never name a system the farm hasn't met: needsMet(s, mentions(text)) in the owner's tests.
const MENTIONS: [RegExp, string][] = [
  [/\bmarlene\b|\bfog\b|\bforecast/i, "marlene"],
  [/\brows?\b|\bsow(ing|n)?\b|\bcrates?\b|\bplanting\b/i, "patch"],
  [/\bthirsty\b|\bdroop|\bwater (the|your) (patch|rows?)\b/i, "patchWater"],
  [/\bbugs?\b|\bsquish/i, "bugs"],
  [/\bhoney\b|\bjars?\b/i, "hives"],
  [/\bbarn\b/i, "barn"],
  [/\bkelp\b|\bfeed\b/i, "feed"],
  [/\btape\b|\bmeasur(e|ing)\b|\b\d+ ?lb\b/i, "measure"],
  [/\bshade\b|\bsail\b/i, "shade"],
  [/\bcrier\b/i, "crier"],
  [/\bcreak/i, "beat:giant.creak"],
  [/\britual|\blucky hat\b/i, "rituals"],
  [/\bmildew\b/i, "mildew"],
];
export function mentions(text: string) {
  const out: string[] = [];
  for (const [re, need] of MENTIONS)
    if (re.test(String(text)) && !out.includes(need)) out.push(need);
  return out;
}
export const needsMet = (s: State, needs: readonly string[] = []) =>
  needs.every((n) =>
    n.startsWith("beat:")
      ? s.story.beats[n.slice(5)] !== undefined
      : !!s.unlocks[n],
  );
