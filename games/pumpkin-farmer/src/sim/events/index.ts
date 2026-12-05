// The surprise director (design §10). Every catalogued event is declared by its owning module:
//   { id, cls: 'notable'|'minor'|'story'|'chain', per: 'day'|'tick', when(s, ctx), rate(s, ctx) -> probability,
//     cooldownDays?, cooldownTicks?, capYear?, capSeason?, urgent?, quiet?, text?(s), fire(s, ctx), tap?(s, ctx, active) }
// The director applies the §10 spacing in 1x-seconds, the pity timer, novelty decay, the 25% share cap and the
// year-1 gap rule, and logs every firing so tests can measure rates. Chains bypass spacing via fireNow().
// Urgent events (weather-driven ones the player must hear about) bypass spacing and the share cap.
//
// s.events = { last: { [id]: { y, d, t } }, count: { [id]: n } (lifetime), year: { [id]: n }, season: { [id]: n },
//              byYear: { [y]: { [id]: n } } (last 3 years, for novelty), notables: n (this year), lastNotable1x,
//              active: [{ id, until, x?, z?, data? }] (pins and timed effects), log: [{ y, d, m, t, id, cls }], logbook }
// Out-events: { type: 'event', id, cls, text, urgent, x?, z? }, { type: 'toast', text, cls }.
//
// [A] The delight lane (plan §3.1; rulings R2, R4, R10): cls 'delight' entries are surprises with a ✦ pin, caused by the
// farm's state. They never go through the notable pass: the lane (section below) gives them their own cadence, guarantees
// year 1's slots, and queues each one as a moment (kind 'delight'), so it lands 12 s of 1x clear of every lesson. Out-events:
// { type: 'event', id, cls: 'delight', pin, text, x, z, cause, slot, fallback } (Skip stops on it: game.stopsSkip), and
// { type: 'lane/skip', slot } when a year-1 slot found no quiet day in its window.
export { catalogue } from "./catalogue.js";
export { isActive, getActive, activate, deactivate } from "./active.js";
export { spacingOk, pityOn } from "./gates.js";
export { fireNow, runDirector } from "./fire.js";
export { laneOk, slotNear } from "./laneGates.js";
export { fireDelight } from "./lane.js";
import type { SimModule, State } from "../types.js";
import { deactivate, getActive } from "./active.js";
import { catalogue } from "./catalogue.js";
import { fireDelight, laneInit, pinExpiry } from "./lane.js";
import { delightOf } from "./laneGates.js";

export default {
  id: "events",
  init(s: State) {
    s.events = {
      last: {},
      count: {},
      year: {},
      season: {},
      byYear: {},
      notables: 0,
      lastNotable1x: null,
      active: [],
      log: [],
      logbook: {},
      lastDelight1x: -1e9,
      delights: [],
      slots: {},
    };
  },
  newYear(s: State) {
    const E2 = s.events;
    Object.assign(E2, {
      year: {},
      season: {},
      notables: 0,
      lastNotable1x: null,
      active: [],
    });
    for (const y of Object.keys(E2.byYear))
      if (+y < s.clock.year - 2) delete E2.byYear[y];
    laneInit(s);
  },
  phase(s: State, ctx, from, to) {
    if (to === "october") s.events.season = {};
    if (from === "grow" && s.mischief?.pin) {
      const pin = s.mischief.pin;
      s.mischief.pin = null;
      delightOf(ctx, pin.id)?.leftAlone?.(s, ctx, pin);
    }
  },
  dayStart(s: State, ctx) {
    s.events.active = s.events.active.filter(
      (a) => a.until == null || a.until >= s.clock.day,
    );
    if (s.events.delights == null) laneInit(s); // (a v3 save mid-migration, or a test's bare state)
    pinExpiry(s, ctx);
  },
  moments: {
    // the lane's queued delight (kind 'delight'): it arrives now
    delight: {
      run(s, ctx, m) {
        const ev = delightOf(ctx, m.data.id);
        if (ev)
          fireDelight(s, ctx, ev, {
            slot: m.data.slot,
            fallback: m.data.fallback,
            cause: m.data.cause,
          });
      },
      drop(s, _ctx, m) {
        const k = m.data.slot,
          slot = k && s.events.slots[k];
        if (k && slot && "pending" in slot) delete s.events.slots[k];
      }, // the slot tries again
    },
  },
  actions: {
    "events/tap": (s, a, ctx) => {
      const act = getActive(s, a.id);
      if (!act) return { ok: false, reason: "nothing there any more" };
      const ev = catalogue(ctx.modules).find((e) => e.id === a.id);
      deactivate(s, a.id);
      ev?.tap?.(s, ctx, act, a);
      return { ok: true };
    },
  },
} satisfies SimModule;
