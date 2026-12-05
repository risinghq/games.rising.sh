// The moments queue (plan §2.1, rulings R2): one per quiet window, merged and dropped.
import { T } from "../tuning.js";
import { own } from "../util.js";
import type {
  ActionOf,
  ActionResult,
  SimModule,
  State,
  Ctx,
  MomentItem,
  CardKind,
  CardOf,
  MomentHandlerId,
  MomentHandlers,
  MomentRun,
  MomentIn,
} from "../types.js";
import { introNear, markChatter, quietWindow } from "./beats.js";
import { line, speak } from "./dialogue.js";

// ------------------------------------------------------------ [foundation] the moments queue (plan §2.1, rulings R2)
// Every chatter-class moment from every track goes through ctx.moment(m): a delight's arrival, a First, a sowing day, a
// tally, a receipt, Grandpa's notes. The growing year has about 8 quiet windows in June and July, not one for every row of
// the calendar, so they take turns: one moment per quiet window (quietWindow: 12 s of 1x clear of lessons, dated lessons
// ahead and other moments), the highest prio first, oldest first among equals. The calendar is what the queue delivers.
//   m = { id, kind, prio = T.moments.prio[kind] ?? 0, maxWaitDays = T.moments.maxWaitDays, merge = null,
//         say = null ([speaker, line | lines]), toast = null (text | { text, cls, icon }), stop = false,
//         mine = false, handler?, data? }
//   - merge: moments queued the same game day with the same key become one beat (sowing + note + row-in + sprouts)
//   - kind 'toast' is low salience ("window open", a minor milestone): it never takes a window, only waits for the lesson
//   - past maxWaitDays a moment is dropped; its handler's drop(s, ctx, m) may file it silently (a First with no banner)
//   - mine: the answer to the player's own tap or card shows at once (it still counts for the 12 s after it)
//   - stop: Skip stops when it shows (a sowing day, a ✦ pin)
//   - threats (heat, creak, slips) are alerts (ctx.alert), never moments: moment() refuses them
// When a moment runs, the handler named by m.handler runs: a module declares
// moments: { [name]: { run(s, ctx, m, group), drop?(s, ctx, m) } }. A moment with no handler just says its `say` and toasts
// its `toast`. Either way one out-event { type: 'moment', id, kind, group, kinds, waited, data, stop?, mine? } goes to the UI.
const THREAT_KINDS = new Set(["alert", "threat"]);
export function moment(s: State, ctx: Ctx, m: MomentIn) {
  const {
    id,
    kind,
    prio,
    maxWaitDays,
    merge,
    say: sayIt,
    toast,
    stop,
    mine,
    threat,
    ...call
  } = m;
  if (
    !id ||
    threat ||
    THREAT_KINDS.has(kind) ||
    own(T.clock.threats, id) !== undefined
  )
    return null;
  const q = s.story.moments,
    d = s.clock.day;
  const item: MomentItem = {
    ...call,
    id,
    kind,
    prio: prio ?? own(T.moments.prio, kind) ?? 0,
    day: d,
    wait:
      maxWaitDays ??
      (kind === "receipt" ? T.moments.receiptWaitDays : T.moments.maxWaitDays),
    merge: merge ?? null,
    say: sayIt ?? null,
    toast: toast ?? null,
    stop: !!stop,
    seq: ++s.story.seq,
    with: [],
  };
  if (mine) {
    runGroup(s, ctx, item, [item], true);
    markChatter(s);
    return item;
  }
  if (q.some((x) => x.id === item.id || x.with.some((w) => w.id === item.id)))
    return null; // already waiting
  const lead =
    item.merge && q.find((x) => x.merge === item.merge && x.day === d);
  if (lead) {
    lead.with.push(item);
    lead.prio = Math.max(lead.prio, item.prio);
    lead.stop ||= item.stop;
    if (lead.kind === "toast" && kind !== "toast") lead.kind = kind; // a toast that merges into a moment takes a window
    return lead;
  }
  q.push(item);
  return item;
}
export const momentWaiting = (s: State) =>
  !!s.story.moments?.some((m) => m.kind !== "toast");

// One pass of the queue (game.js: every morning and weekend minute, after the beats and the director).
export function runMoments(s: State, ctx: Ctx) {
  const q = s.story.moments;
  if (!q?.length) return null;
  const d = s.clock.day;
  const late = q.filter((m) => d - m.day > m.wait);
  if (late.length) {
    s.story.moments = q.filter((m) => !late.includes(m));
    for (const m of late) dropMoment(s, ctx, m);
  }
  if (s.clock.hands) return null; // nothing shows over a close-up
  // low-salience toasts: never a window, only clear of the lesson just said and the one due now
  const last = s.story.lastIntro1x,
    now = s.clock.clock1x;
  if (
    (last == null || now - last >= T.story.chatterGap1x) &&
    !introNear(s, ctx, 0)
  ) {
    for (let n = 0; n < T.moments.toastsPerPass; n++) {
      const t = s.story.moments.find((m) => m.kind === "toast");
      if (!t) break;
      take(s, t);
      runGroup(s, ctx, t, [t, ...t.with]);
    }
  }
  if (!momentWaiting(s) || !quietWindow(s, ctx)) return null;
  let best: MomentItem | undefined;
  for (const m of s.story.moments)
    if (
      m.kind !== "toast" &&
      (!best ||
        m.prio > best.prio ||
        (m.prio === best.prio && m.seq < best.seq))
    )
      best = m;
  if (!best) return null;
  take(s, best);
  runGroup(s, ctx, best, [best, ...best.with]);
  markChatter(s);
  return best.id;
}
const take = (s: State, m: MomentItem) => {
  s.story.moments = s.story.moments.filter((x) => x !== m);
};

const handlerCache = new WeakMap<readonly SimModule[], MomentHandlers>();
function handlersOf(ctx: Ctx) {
  let h = handlerCache.get(ctx.modules);
  if (!h) {
    h = {};
    for (const mod of ctx.modules) Object.assign(h, mod.moments);
    handlerCache.set(ctx.modules, h);
  }
  return h;
}
export function answerCard<K extends CardKind>(
  s: State,
  c: CardOf<K>,
  choice: string,
  ctx: Ctx,
  a: ActionOf<"card/answer">,
): ActionResult | undefined {
  for (const m of ctx.modules) {
    const h = m.cards?.[c.kind];
    if (h) return h(s, c, choice, ctx, a);
  }
  return undefined;
}
function runHandler<H extends MomentHandlerId>(
  s: State,
  ctx: Ctx,
  m: MomentRun<H>,
  group: MomentItem[],
) {
  handlersOf(ctx)[m.handler]?.run(s, ctx, m, group);
}
function dropHandler<H extends MomentHandlerId>(
  s: State,
  ctx: Ctx,
  m: MomentRun<H>,
) {
  handlersOf(ctx)[m.handler]?.drop?.(s, ctx, m);
}
function runGroup(
  s: State,
  ctx: Ctx,
  lead: MomentItem,
  group: MomentItem[],
  mine = false,
) {
  const d = s.clock.day,
    order = [...group].sort((a, b) => b.prio - a.prio || a.seq - b.seq);
  const said: Record<string, string[]> = {}; // one card per speaker: their lines merge (<= 3)
  for (const m of order) {
    if (m.handler !== undefined) runHandler(s, ctx, m, order);
    if (m.say) {
      const [who, ln] = m.say;
      (said[who] ||= []).push(...(Array.isArray(ln) ? ln : [ln]));
    }
    if (m.toast) {
      const o = typeof m.toast === "string" ? { text: m.toast } : m.toast;
      ctx.emit({
        type: "toast",
        text: line(s, o.text),
        cls: o.cls || "",
        icon: o.icon || "sparkle",
      });
    }
    if (m.kind === "receipt") s.story.receiptDay = d;
  }
  for (const [who, lines] of Object.entries(said))
    speak(s, ctx, who, lines.slice(0, T.story.linesPerCard));
  ctx.emit({
    type: "moment",
    id: lead.id,
    kind: lead.kind,
    group: order.map((m) => m.id),
    kinds: order.map((m) => m.kind),
    waited: d - Math.min(...order.map((m) => m.day)),
    data: lead.data,
    stop: order.some((m) => m.stop),
    mine,
  });
}
function dropMoment(s: State, ctx: Ctx, m: MomentItem) {
  for (const x of [m, ...m.with])
    if (x.handler !== undefined) dropHandler(s, ctx, x);
  ctx.emit({
    type: "momentDrop",
    id: m.id,
    kind: m.kind,
    group: [m.id, ...m.with.map((x) => x.id)],
    waited: s.clock.day - m.day,
  });
}
// Everything still waiting goes (a new year, the end of the season): each is dropped through its handler.
export function dropMoments(s: State, ctx: Ctx) {
  const q = s.story.moments || [];
  s.story.moments = [];
  for (const m of q) dropMoment(s, ctx, m);
}
