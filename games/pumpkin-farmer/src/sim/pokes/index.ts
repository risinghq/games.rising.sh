// [D] Every tap answers (plan §3.4), and Grandpa's six notes from his old biscuit tin (plan §3.5 as cut by rulings R0, R15).
//
// What the player should feel at each step:
//   - Apr 1, the first poke: "the world answers me". The hives say why the bees stay in ("Nobody's home. Too damp out for
//     bees."), and once Hal has named the fog, they say it with her name. The lighthouse goes BWAAAMP; three blasts in five
//     seconds startle whoever is visiting (track A's after hook on world/poke reads res.burst).
//   - A locked thing: "not yet, but I know when". The rows before Gran plans October, the barn before September and the stand
//     before opening day each name the stop that opens them, with its date and a countdown from the Road (road(s)).
//   - Biscuit: a roll, a show-off, and on the third poke of a day a fetch; Biscuit digs in the bramble about once a week.
//   - Grandpa's notes: a voice from the family, each a few days before the thing it's about. They come with the dog's dig
//     (track A), on sowing days (with that day's sowing beat: the merge key `sow{day}`), in a bottle in the otter's kelp
//     (track A, or the kelp pin), from a fetch or a dig in the bramble, or, failing all those, on the porch by their date.
// Honesty: pokes and finds never draw from a stream (keyed hashes only), never pay, and never name a system the farm hasn't
// met (each line is checked against story.mentions / needsMet when it is picked).
//
// State: s.pokes = { counts: { [target]: { d, n } }, noticed: {}, finds: [], notes: [{ n, y, d, via, read }], pile: [n] (notes
//   waiting on the porch), digNext } (noticed and finds stay empty in Wave 1: the wider finds pool is Wave 2, rulings R1).
// Actions: world/poke { id, row?, burst? } -> { ok, text, fx, burst?, note? }; pokes/read -> reads the oldest note on the porch.
// Exports: find(s, ctx, source, { merge, mine }) (the seam: track A's dig and bottle, track B's sowing days), notesDue(s),
//   POKES_LINES, TARGETS.
// Out-events: { type: 'note', n, via, mine } when a note is read; { type: 'notePorch', n } when one is left on the porch.
export { POKES_LINES } from "./lines.js";
export { TARGETS } from "./targets.js";
export { find, notesDue } from "./notes.js";
import type { SimModule, State } from "../types.js";
import { fail } from "./ctx.js";
import { POKES_LINES as LINES } from "./lines.js";
import { find, morning } from "./notes.js";
import { poke } from "./poke.js";

export default {
  id: "pokes",
  init(s: State) {
    s.pokes = {
      counts: {},
      noticed: {},
      finds: [],
      notes: [],
      pile: [],
      digNext: 0,
    };
  },
  newYear(s: State) {
    s.pokes.counts = {};
    s.pokes.digNext = 0;
  },
  dayStart(s, ctx) {
    morning(s, ctx);
  },
  actions: {
    "world/poke": (s, a, ctx) => poke(s, ctx, a),
    // a note left by the stand: read it now (it answers the player's own tap)
    "pokes/read": (s, _a, ctx) => {
      const P = s.pokes,
        n = P.pile[0],
        said = n == null ? undefined : LINES.notes[n - 1];
      if (n == null || said === undefined) return fail("nothing on the porch");
      P.pile = P.pile.slice(1);
      // how it got there, since its own moment never showed: for note 1 that's the first the player hears of the tin
      const toast = {
        text: n === 1 ? LINES.carrier.porch1 : LINES.carrier.porch,
        icon: "scrapbook",
      };
      ctx.moment({
        id: `note:${n}:read`,
        kind: "note",
        handler: "note",
        mine: true,
        say: ["grandpa", said],
        toast,
        data: { n, via: "porch", mine: true },
      });
      return { ok: true, n };
    },
  },
  after: {
    // the scripted kelp's pin (year 1, Aug 18) until track A's otter brings it: a bottle in the kelp
    "events/tap": (s, a, _res, ctx) => {
      if (a.id === "kelp") find(s, ctx, "bottle", { mine: true });
    },
    // "Plant now": the row is in, and a note may ride it
    "patch/plant": (s, a, _res, ctx) => {
      if (s.patch?.rows?.[a.row]?.plantedDay === s.clock.day)
        find(s, ctx, "sowing", { mine: true });
    },
  },
  moments: {
    note: {
      run(s, ctx, m) {
        const n = m.data.n;
        if (!n) return;
        const x = s.pokes.notes.find((k) => k.n === n && k.read == null);
        if (x) x.read = s.clock.day;
        ctx.emit({ type: "note", n, via: m.data.via, mine: m.data.mine });
      },
      // no quiet moment came for it: it waits on the porch (by the stand) until it's read, never lost
      drop(s, ctx, m) {
        const n = m.data.n;
        if (!n) return;
        if (!s.pokes.pile.includes(n)) s.pokes.pile = [...s.pokes.pile, n];
        ctx.emit({ type: "notePorch", n });
      },
    },
  },
} satisfies SimModule;
