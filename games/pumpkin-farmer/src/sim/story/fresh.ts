// Never the same line twice (plan §3.3).
import type { Rng } from "../rng.js";
import { next } from "../rng.js";
import type { State, FreshEntry } from "../types.js";

// ------------------------------------------------------------ [foundation] never the same line twice (plan §3.1)
// fresh(s, rng, key, list): a pick from list that never repeats until the pool is used up (a shuffled round), then starts a
// new round that never opens with the line just said. Entries are strings or { t, when?(s), w? } (state-gated, weighted). The memory lives
// in s.story.said[key] across years (capped at 400 keys). rng: a stream (ctx.rng('chatter')) or a keyed makeRng(...): pass
// the stream whose timing the line follows, never weather, crowd or rivals. Returns the entry's text (fill it with ctx.line).
export function fresh(
  s: State,
  rng: Rng,
  key: string,
  list: readonly FreshEntry[],
) {
  const said = s.story.said;
  const pool: [FreshLine, number][] = [];
  list.forEach((e, i) => {
    const o = typeof e === "string" ? { t: e } : e;
    if (!o.when || o.when(s)) pool.push([o, i]);
  });
  const first = pool[0];
  if (!first) return null;
  let mem = said[key] ?? [];
  const free = (ex: readonly number[]) =>
      pool.filter(([, i]) => !ex.includes(i)),
    heavy = (c: [FreshLine, number][]) => c.filter(([o]) => (o.w ?? 1) > 0);
  let cand = heavy(free(mem));
  if (!cand.length) {
    // the round is used up: a new one, never opening with the line just said
    const last = mem.slice(-1);
    mem = [];
    cand = heavy(free(last));
    if (!cand.length) cand = free(last); // (a weightless line only when it is the one way not to repeat)
    if (!cand.length) cand = pool; // a pool of one
  }
  let total = 0;
  for (const [o] of cand) total += Math.max(0, o.w ?? 1);
  let x = next(rng) * total,
    pickI = cand[cand.length - 1] ?? first;
  for (const c of cand) {
    x -= Math.max(0, c[0].w ?? 1);
    if (x < 0) {
      pickI = c;
      break;
    }
  }
  delete said[key]; // re-insert: the oldest keys go first when the memory is full
  said[key] = [...mem, pickI[1]];
  for (const k of Object.keys(said).slice(0, -FRESH_KEYS)) delete said[k];
  return pickI[0].t;
}
export type FreshLine = Exclude<FreshEntry, string>;
const FRESH_KEYS = 400;
