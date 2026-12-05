// Story: the dialogue queue, blocking decision cards, the single Next-up goal, the onboarding beat runner,
// the story log (Crier and scrapbook material) and the shared line pools (design §3, §11, §12).
//
// s.story = { dialog: [{ id, speaker, lines, beat?, pause?, glide?, highlight? }], cards: [{ id, kind, data }],
//             goal: { id, text, target, since } | null, beats: { [beatId]: clock1x }, lastIntro1x,
//             log: [{ year, day, id, score, vars }], replay: { [beatId]: { speaker, lines } }, seq }
// Card data convention: { title, text, speaker?, choices: [{ id, label, sub }], defaultChoice }. The owning
// module's cards[kind](s, card, choice, ctx, action) resolves it; unknown kinds just close.
// Out-events: dialog, card, cardDone, goal, goalDone, beat.
//
// [foundation] the growing-year helpers (plan §6.1, rulings R2; contract in docs/architecture.md §3.5):
//   s.story.moments  the moments queue: ctx.moment({ id, kind, prio, maxWaitDays, merge, ... }), one per quiet window
//   s.story.receipts [{ id, kind, due, data, say? }]: the consequence of a choice, said later through the queue
//   s.story.said     fresh()'s memory: { [key]: [indices said since the bag was last refilled] } (across years, <= 400 keys)
//   s.story.heard    [[text, year]]: the Giant's receipt lines lately said (giant.ts receiptFresh)
//   s.story.stamps   { [id]: { y, d } }: stamps, recorded silently in Wave 1 (stamp())
//   s.story.alerts   { [alertId]: [year, day] }: the last time each alert came (the threat rule in game.js, quiet())
//   s.story.receiptDay  the day the last receipt was said (at most one every T.story.receiptGapDays)
// More out-events: moment { id, kind, group, kinds, waited, data, stop?, mine? }, momentDrop { id, kind, waited },
//   road { id, day } (a non-beat stop on the Road was reached: a planned row went in), stamp { id }.
export { SPEAKERS, SPECIES, SURNAMES, DEFAULT_FARM } from "./cast.js";
export { LINES } from "./lines.js";
export { vars, line, card } from "./dialogue.js";
export { say } from "./say.js";
export { goal, goalDone, goalLapse, log, yearLog } from "./goals.js";
export {
  allBeats,
  runBeats,
  markIntro,
  markChatter,
  introNear,
  quietWindow,
} from "./beats.js";
export { quietForChatter } from "./chatter.js";
export { moment, momentWaiting, runMoments, dropMoments } from "./moments.js";
export { receipt } from "./receipts.js";
export { fresh } from "./fresh.js";
export { stamp } from "./stamps.js";
export { road, nextStop, quiet } from "./road.js";
export { mentions, needsMet } from "./lint.js";
import type { SimModule, State } from "../types.js";
import { goalDone, goalLive, lapseDue, log } from "./goals.js";
import { answerCard, dropMoments } from "./moments.js";
import { receiptsDue } from "./receipts.js";
import { roadReached } from "./road.js";

// ------------------------------------------------------------ module
export const fail = (reason: string) => ({ ok: false, reason });
export default {
  id: "story",
  init(s: State) {
    s.story = {
      dialog: [],
      cards: [],
      goal: null,
      beats: {},
      lastIntro1x: null,
      log: [],
      replay: {},
      seq: 0,
      moments: [],
      receipts: [],
      receiptDay: null,
      said: {},
      heard: [],
      stamps: {},
      alerts: {},
    };
  },
  newYear(s: State, ctx) {
    s.story.lastIntro1x = null;
    s.story.lastChatter1x = null;
    s.story.goal = null;
    s.story.receiptDay = null;
    dropMoments(s, ctx);
    s.story.receipts = []; // a receipt belongs to its year's choice
  },
  dayStart(s, ctx) {
    goalLive(s, ctx);
    roadReached(s, ctx);
    receiptsDue(s, ctx);
  },
  tick(s: State, ctx) {
    if (s.story.goal) goalLive(s, ctx);
  },
  dayEnd(s, ctx) {
    lapseDue(s, ctx);
  },
  phase(s: State, ctx, from, to) {
    if (from === "newgame" && to === "grow")
      log(s, ctx, "arrive", 1, { farm: s.meta.farmName });
    if (to === "weighoff" || to === "winter") {
      lapseDue(s, ctx, true);
      dropMoments(s, ctx);
    } // nothing from the season outlives it
  },
  actions: {
    "story/dialogSeen": (s, a, ctx) => {
      const i = a.id ? s.story.dialog.findIndex((d) => d.id === a.id) : 0;
      if (i < 0 || !s.story.dialog.length) return fail("no such dialog");
      const [d] = s.story.dialog.splice(i, 1);
      if (!d) return fail("no such dialog");
      ctx.emit({ type: "dialogDone", id: d.id, beat: d.beat });
      return { ok: true };
    },
    "card/answer": (s, a, ctx) => {
      const i = s.story.cards.findIndex((c) => c.id === a.id);
      if (i < 0) return fail("no such card");
      const c = s.story.cards[i];
      if (!c) return fail("no such card");
      const choices = c.data.choices;
      const choice = a.choice ?? c.data.defaultChoice ?? choices?.[0]?.id;
      if (
        choices?.length &&
        !c.data.free &&
        !choices.some((ch) => ch.id === choice)
      )
        return fail("not a choice on this card");
      s.story.cards.splice(i, 1);
      const r = answerCard(s, c, choice, ctx, a);
      ctx.emit({ type: "cardDone", id: c.id, kind: c.kind, choice });
      return { ok: true, ...(r || {}) };
    },
    "story/goalDone": (s, a, ctx) =>
      goalDone(s, ctx, a.id) ? { ok: true } : fail("not the current goal"),
    "story/replay": (s, a, ctx) => {
      const r = s.story.replay[a.id];
      if (!r) return fail("nothing to replay");
      s.story.dialog.push({
        id: "d" + ++s.story.seq,
        speaker: r.speaker,
        lines: r.lines,
        replay: a.id,
      });
      ctx.emit({ type: "dialog", speaker: r.speaker });
      return { ok: true };
    },
  },
} satisfies SimModule;
