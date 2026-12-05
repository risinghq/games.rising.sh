// The weigh-off (design §8): the climax of every year, on the farm's Q.S.C. Official Scale, Mon Oct 26.
//
// What the player should feel at each step (design §13), and what makes it so:
//   The eve (Y1)       a smile and a shiver: giggles in the corn, the glint of a mask; next morning, tiny footprints.
//   Night Watch (Y2+)  comic dread: 8 pairs of eyes, 1.4 s each (1.1 from Y4). Two misses are free, then scratches,
//                      then the painted mustache at 6+. Floodlights, Officer Mavis and Biscuit take some of the load.
//   Dawn               "it's here": the rivals' giants roll in on pallets with their boasts on placards.
//   The Weighmaster    the year's surprise. Never seen before this morning: Marlene rolls in over the empty scale, he
//                      plops down inside her, she lifts, the crowd gasps. Deadpan: "I am the Weighmaster."
//   HEAVE              nervous laughter, teamwork: 4 beats on a shrinking ring, the crowd chants. Decent timing risks
//                      under 1% of a crack, sloppy timing ~6%; a scuff costs a Prettiest mark. Mavis plays dead (+1 beat).
//   Inspection         dread: the flashlight finds the crack you treated (or didn't). PASS, or EXHIBITION ONLY.
//   Prettiest          a warm-up you can win: Vale is the favourite; Grandpa's line wins ~15-20% in year 1.
//   Heaviest           suspense: ascending published estimates (Big Tom's +20% boast puts him late), raccoons first,
//                      Hoot last by lantern. Your own reveal is never skippable: the card read, the slot-machine digits,
//                      the crowd chanting each hundred, the slow crawl past the chart. "I yelled at my phone."
//   Heavy / light      the sun breaks through, or the fog rolls in: "what made her light?" (kelp vs Heavy water).
//   Results            pride or a vow: prizes, Personal Best, the Cove record (1,612 lb, Vance Sr., 1987), the verdict.
//   The numbers (tests/balance/weighoff.test.js): Balanced wins Heaviest 8-20% in Y1 rising to 30-55%; the reveal changes
//   your place vs estimate order in >= 25% of weigh-offs; the last two weigh-ins decide your place >= 40% of the time.
//
// Everything random about the rivals comes from the 'rivals' stream, drawn at the start of each year in a fixed order,
// so results never depend on player actions (the rubber band, +6% for the rival you beat last year, is narrative).
// The true weights are fixed long before the eve; the weigh-off reveals them, it never rolls them.
//
// s.weighoff = {
//   year, stage ('eve'|'watch'|'dawn'|'arrive'|'lift'|'inspect'|'pretty'|'heavy'|'results'), i (step index),
//   steps: [{ k: 'eve'|'watch'|'dawn'|'arrive'|'welcome'|'lift'|'inspect'|'pretty'|'weigh'|'results', done?, ...data }],
//   entries: [{ id, you, plot?, name, grower, farm, species, est (published, null = won't say), sortEst, gag?, W?, chart?,
//     dq, exhibition?, weighed, pct?, beauty?, pallet }], order: [entry ids, weigh-in order],
//   rivals: { [id]: { W, chart, est, dq, show, gag, name, vows } } (this year's field, rolled on Apr 1; W stays hidden
//     from the UI until that entry is weighed), rolls: { heist, swarm }, heist: bool,
//   pretty: { judges, board: [{ id, cards, total }], place } | null, results: { ... } | null,
//   lines: { [rivalId]: { W, year } } (the Grange names lines by these), history: [{ year, place, W, ... }],
//   best: { W, year, name } | null, record: { W, who, year, you? }, vows: rivalId | null, forklift: year offered }
// Actions: weighoff/next, weighoff/watch { hits: [pair index] }, weighoff/heave { plot, beats: ['perfect'|'good'|'wobble'] },
//   weighoff/skipRivals (from Y2). Cards: forklift (Y2+ September prep).
// Out-events: weighoff/stage { stage, step }, weighoff/watched { misses, scratches, mustache }, weighoff/heaved { plot,
//   grades, scuff, crack }, weighoff/inspected { plot, pass }, weighoff/weighed { id }, weighoff/results { place, total }.
// Cross-slice helpers: crierBoasts(s), heistInterest(s), current(s), entryOf(s, id), judgesFor(year), rivalField(s),
//   rankOf(entries), places(s) (see each for its signature).
export { RIVALS, STAGES } from "./ctx.js";
export type { Weighed } from "./ctx.js";
export { rivalField, crierBoasts, heistInterest } from "./rivals.js";
export {
  current,
  entryOf,
  heaviestId,
  judgesFor,
  rankOf,
  places,
  chartWords,
} from "./lookups.js";
import { dayOf } from "../calendar.js";
import { runBeats } from "../story.js";
import { has, blocker, CATALOGUE } from "../economy.js";
import * as giant from "../giant.js";
import type { SimModule } from "../types.js";
import { ACTIONS, inWeighoff } from "./actions.js";
import { BEATS } from "./beats.js";
import { botBeats, botHits } from "./bots.js";
import { L, LF, RV, WO } from "./ctx.js";
import { start } from "./day.js";
import { EVENTS } from "./events.js";
import { forkliftCard } from "./forklift.js";
import { current } from "./lookups.js";
import { rollYear } from "./rivals.js";
import { finish } from "./steps.js";

export default {
  id: "weighoff",
  init(s, ctx) {
    const { rivals, rolls } = rollYear(s, ctx, null);
    s.weighoff = {
      year: s.clock.year,
      stage: null,
      i: -1,
      steps: [],
      entries: [],
      order: [],
      rivals,
      rolls,
      heist: false,
      pretty: null,
      results: null,
      lines: {},
      history: [],
      best: null,
      record: { ...RV.record },
      vows: null,
      forklift: 0,
    };
  },
  newYear(s, ctx) {
    Object.assign(
      s.weighoff,
      {
        year: s.clock.year,
        stage: null,
        i: -1,
        steps: [],
        entries: [],
        order: [],
        heist: false,
        pretty: null,
        results: null,
      },
      rollYear(s, ctx, s.weighoff.vows),
    );
  },
  phase(s, ctx, from, to) {
    if (to === "weighoff") {
      start(s, ctx);
      runBeats(s, ctx);
    }
    if (from === "weighoff" && s.weighoff.stage !== "done") finish(s, ctx);
  },
  dayStart(s, ctx) {
    // September prep (Y2+): the forklift rental, once a year, if she is alive and there is no lifting ring
    const y = s.clock.year;
    if (
      s.clock.phase === "grow" &&
      y >= LF.forkliftFrom &&
      s.clock.day >= dayOf(WO.forkliftCard) &&
      s.weighoff.forklift !== y &&
      giant.enterable(s).length &&
      !has(s, "ring")
    ) {
      s.weighoff.forklift = y;
      forkliftCard(s, ctx);
    }
  },
  actions: ACTIONS,
  cards: {
    forklift(s, _card, choice, ctx) {
      if (choice !== "rent") return undefined;
      const why = blocker(s, "forklift");
      if (why) {
        ctx.emit({
          type: "toast",
          text: why.charAt(0).toUpperCase() + why.slice(1),
          cls: "bad",
        });
        return undefined;
      }
      const it = CATALOGUE.forklift;
      ctx.money(-it.price, "rentals");
      s.owned.forklift = {
        y: s.clock.year,
        d: s.clock.day,
        n: (s.owned.forklift?.n || 0) + 1,
      };
      ctx.emit({
        type: "toast",
        text: L.forklift.rented,
        cls: "good",
        icon: "scale",
      });
      return undefined;
    },
  },
  beats: BEATS,
  events: EVENTS,
  bot(s, _ctx, P) {
    if (!inWeighoff(s)) return undefined;
    const st = current(s);
    if (!st) return undefined;
    if (st.k === "watch" && !st.done)
      return { type: "weighoff/watch", hits: botHits(s, P, st) };
    if (st.k === "lift" && !st.done && !st.auto)
      return {
        type: "weighoff/heave",
        plot: st.plot,
        beats: botBeats(s, P, st),
      };
    return { type: "weighoff/next" };
  },
  summary(s) {
    const h = s.weighoff.history.at(-1);
    return {
      place: h?.place ?? 0,
      prizes: h?.total ?? 0,
      won: h?.place === 1 ? 1 : 0,
      crown: h?.crown ? 1 : 0,
      record: h?.record ? 1 : 0,
    };
  },
} satisfies SimModule;
