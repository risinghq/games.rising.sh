// Bots: skill instead of thumbs.
import { makeRng, next } from "../rng.js";
import { hash32 } from "../util.js";
import type { State, Policy } from "../types.js";
import type { Grade, WeighoffStepOf } from "../state.js";

// ------------------------------------------------------------ bots: skill instead of thumbs
// Policy fields read: lift (0..1, the chance a beat is on time; novice 0.5, balanced 0.85, idle none = 0), watch (else lift).
export function botBeats(s: State, P: Policy, st: WeighoffStepOf<"lift">) {
  const r = makeRng(hash32(s.seed, s.clock.year, "botlift", st.plot)),
    skill = P.lift ?? 0;
  return Array.from({ length: st.beats }, (): Grade => {
    const u = next(r);
    return u < skill * 0.5 ? "perfect" : u < skill ? "good" : "wobble";
  });
}
export function botHits(s: State, P: Policy, st: WeighoffStepOf<"watch">) {
  const r = makeRng(hash32(s.seed, s.clock.year, "botwatch")),
    skill = P.watch ?? P.lift ?? 0;
  return st.pairs.filter(() => next(r) < skill).map((p) => p.k);
}
