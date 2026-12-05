// Poking: finding the target, its locks, Biscuit's fetch and dig.
import { fresh, line, road, needsMet, mentions } from "../story.js";
import { makeRng } from "../rng.js";
import { hash32, own } from "../util.js";
import { lockSuffix, type RoadStop } from "../road-lines.js";
import type { State, ActionOf, Ctx, FreshEntry } from "../types.js";
import { fail } from "./ctx.js";
import { STAGE, TARGETS, type PokeEntry, type PokeX } from "./targets.js";

// zone ids that aren't their target's name
const ALIAS: Record<string, string> = { weighmaster: "scale" };

// Which table answers a tap on this thing now: a row may be bramble, locked or the patch's own.
function targetOf(s: State, id: string, a: ActionOf<"world/poke">) {
  if (id !== "row") return own(ALIAS, id) || id;
  const row = s.patch?.rows?.[(a.row ?? 0) | 0];
  if (!row?.open) return "bramble";
  return s.unlocks.patch ? "row" : "rowLocked";
}
// The Road stop that opens a locked thing.
const LOCKS = {
  plan: (st: RoadStop) =>
    ["patch.plant", "patch.table", "patch.seedLetter"].includes(st.id),
  barn: (st: RoadStop) => st.id === "patch.barn",
  open: (st: RoadStop) => st.kind === "weekend",
};
export type LockId = keyof typeof LOCKS;
function stopFor(s: State, ctx: Ctx, lock: LockId) {
  const d = s.clock.day;
  return (
    road(s, ctx).find(
      (st) => !st.done && st.day != null && st.day >= d && LOCKS[lock](st),
    ) || null
  );
}
// Every line is checked against what the farm has met (needs lint, plan §2.1): its index stays put so fresh() remembers it.
const gate = (lines: readonly FreshEntry[]): FreshEntry[] =>
  lines.map((l) => {
    const o: { t: string; when?: (s: State) => boolean } =
        typeof l === "string" ? { t: l } : l,
      need = mentions(o.t);
    return {
      t: o.t,
      when: (s: State) => (!o.when || o.when(s)) && needsMet(s, need),
    };
  });
const GATED = new WeakMap<PokeEntry, FreshEntry[]>();
const gated = (e: PokeEntry) => {
  let g = GATED.get(e);
  if (!g) GATED.set(e, (g = gate(e.lines)));
  return g;
};

export function poke(s: State, ctx: Ctx, a: ActionOf<"world/poke">) {
  const id = String(a.id ?? ""),
    key = targetOf(s, id, a),
    table = own(TARGETS, key);
  if (!table) return fail("nothing to poke there");
  const P = s.pokes,
    d = s.clock.day,
    prev = P.counts[key],
    c = prev?.d === d ? prev : { d, n: 0 };
  P.counts[key] = c;
  c.n++;
  const f = s.weather?.f ?? 0.5,
    row = (a.row ?? 0) | 0;
  const x: PokeX = {
    n: c.n,
    burst: (a.burst ?? 0) | 0,
    row,
    f,
    pct: Math.round(f * 100),
  };
  const k = table.findIndex((e) => !e.when || e.when(s, x));
  const e = table[k < 0 ? table.length - 1 : k];
  if (!e) return fail("nothing to poke there");
  // keyed dice: a poke never moves a stream (the same seed, day, thing and count always says the same)
  const rng = makeRng(hash32(s.seed, s.clock.year, d, "poke", key, c.n));
  const stage = s.patch?.rows?.[row]?.stage;
  const vars = {
    pct: x.pct,
    r: row + 1,
    stage: (stage && own(STAGE, stage)) || "good dirt",
  };
  const pick = fresh(s, rng, `poke:${key}:${k}`, gated(e));
  let text = pick != null ? line(s, pick, vars) : "";
  const out = e.act?.(s, ctx) || null;
  if (out?.text) text = out.text;
  const first = e.lines[0];
  if (!text && first !== undefined)
    text = line(s, typeof first === "string" ? first : first.t, vars);
  if (e.lock) text += lockSuffix(stopFor(s, ctx, e.lock), d);
  return {
    ok: true,
    id: key,
    text,
    fx: e.burst ? "burst" : out?.note ? "note" : null,
    burst: !!e.burst,
    note: out?.note ?? null,
  };
}
