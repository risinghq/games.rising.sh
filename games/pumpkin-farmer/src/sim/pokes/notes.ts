// Grandpa's notes (plan §3.5): when each is due, how it is found, and Biscuit's two ways to carry one.
import { T } from "../tuning.js";
import { dayOf } from "../calendar.js";
import { own } from "../util.js";
import type { State, Ctx } from "../types.js";
import { TP } from "./ctx.js";
import { POKES_LINES as LINES } from "./lines.js";
import type { PokeFind } from "./targets.js";

// ------------------------------------------------------------ Grandpa's notes
const NOTE_BY = TP.notes.map((n) => dayOf(n.by));
const sown = (s: State) =>
  (s.patch?.rows || []).filter((r) => r.open && r.plantedDay != null).length;
const foundN = (s: State, n: number) => s.pokes.notes.some((x) => x.n === n);
// The next note to find (they come in order) and whether this source may carry it today.
function nextNote(s: State, source: string) {
  const i = TP.notes.findIndex((_, k) => !foundN(s, k + 1));
  if (i < 0) return -1;
  const N = TP.notes[i];
  if (!N) return -1;
  if (source !== "porch" && !N.via.includes(source)) return -1;
  if (N.from && s.clock.day < dayOf(N.from)) return -1;
  if (N.rows && source !== "porch" && sown(s) < N.rows) return -1;
  return i;
}
// A find for this source ('dig' | 'sowing' | 'fetch' | 'bramble' | 'pouch' | 'bottle' | 'porch'), or null. In Wave 1 the
// only finds are Grandpa's six notes, in year 1, one a day, in order. The note's moment is queued here: { merge } makes it
// one beat with the caller's own moment that day (a sowing day: `sow{day}`), { mine } shows it at once (it answers the
// player's own tap: the dig's ✦, a fetch). Returns { n, line, via } so the caller can mention it, never say it again.
export function find(
  s: State,
  ctx: Ctx,
  source: string,
  {
    merge = null,
    mine = false,
  }: { merge?: string | null; mine?: boolean } = {},
) {
  const P = s.pokes,
    d = s.clock.day,
    y = s.clock.year;
  if (
    y !== 1 ||
    s.clock.phase !== "grow" ||
    P.notes.some((x) => x.y === y && x.d === d)
  )
    return null;
  const i = nextNote(s, source);
  if (i < 0) return null;
  const n = i + 1,
    said = LINES.notes[i];
  if (said === undefined) return null;
  P.notes.push({ n, y, d, via: source, read: null });
  const toast =
    source === "porch" && n === 1
      ? LINES.carrier.porch1
      : (own(LINES.carrier, source) ?? null);
  // a porch note waits a little for a quiet moment, then sits on the porch until it's read (pokes/read)
  const wait = source === "porch" ? TP.porchWait : T.moments.maxWaitDays;
  ctx.moment({
    id: `note:${n}`,
    kind: "note",
    handler: "note",
    mine,
    merge,
    maxWaitDays: wait,
    say: ["grandpa", said],
    toast: toast ? { text: toast, icon: "scrapbook" } : null,
    data: { n, via: source, mine },
  });
  return { n, line: said, via: source };
}
// Which notes are still to come, and by when (tests, the debug overlay).
export const notesDue = (s: State) =>
  TP.notes.map((_N, i) => ({
    n: i + 1,
    by: NOTE_BY[i],
    found: foundN(s, i + 1),
  }));

export function morning(s: State, ctx: Ctx) {
  if (s.clock.year !== 1 || s.clock.phase !== "grow") return;
  const d = s.clock.day;
  // a sowing morning carries the next note (track B's sowing moment carries it too: find() gives it once)
  if ((s.patch?.rows || []).some((r) => r.open && r.plantedDay === d))
    find(s, ctx, "sowing", { merge: `sow${d}` });
  // failing every carrier, Biscuit leaves it by the stand on its morning
  const i = TP.notes.findIndex((_, k) => !foundN(s, k + 1));
  const by = NOTE_BY[i];
  if (by !== undefined && d >= by) find(s, ctx, "porch");
}

// Biscuit's third poke of the day: a fetch. A note when one is due by fetch (note 6), else a stick (the line).
export function fetch(s: State, ctx: Ctx): PokeFind | null {
  const note = find(s, ctx, "fetch", { mine: true });
  return note ? { text: LINES.carrier.fetch, note: note.n } : null;
}
// Biscuit digs in the bramble about once a week: a note when one is due by a dig, else whatever he finds (the line).
export function dig(s: State, ctx: Ctx): PokeFind | null {
  s.pokes.digNext = s.clock.day + TP.digEvery;
  const note = find(s, ctx, "bramble", { mine: true });
  return note ? { text: LINES.carrier.bramble, note: note.n } : null;
}
