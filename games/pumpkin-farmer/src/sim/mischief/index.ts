// [Track A] Visitors: the Cove notices your farm (plan §3.2, §3.3; rulings R4, R5, R15, R16). Biscuit digs up Grandpa's old
// biscuit tin, a harbor seal naps in the pea soup, an otter floats by with her pup, a possum plays dead in a grey-day row,
// skunks shelter under your sail in the heat, and Pamela from next door hops the fence on sunny days. Each is a delight in
// the lane (events.js): caused by the weather or the farm, a ✦ pin over it, a camera moment when you tap it, and a "left
// alone" outcome that is always fine.
//
// What the player should feel, and what makes it so (tests/sim/dropins.test.js, pamela.test.js, balance/mischief.test.js):
//   Apr 7-12  Biscuit trots out of the bramble with a rusty tin: "oh, the dog!" Tap: Gran on Grandpa's biscuit tin, and
//             his first note (track D's find). The ✦ is learned on something lovely, with nothing to manage.
//   fog       a seal on the beach (or in a damp aisle, or by the giant) only in pea soup or rain, and she leaves when
//             Marlene lifts: "who's that? oh, it's foggy". Tap: she barks, and her coat goes in the book (5 to meet).
//   sun       Pamela hops the fence only when Marlene's out (f < 0.45). The bubble's two buttons look the same; grazing
//             the bramble shows at once (its lumps vanish, Gran says how much of the row is clear) and takes $50 a day off
//             that row in the winter shop; whistling sends Biscuit to walk her home. Year 1 she only finds the bramble and
//             the washing line (nothing she does hurts a row or the giant in year 1, rulings R5, R16), so in year 1 the
//             choice is flavour (graze is the better deal and says so); from year 2 rows and the giant are on her menu and
//             the bubble says plainly what she'll eat, so reading it is the skill.
//   grey day  a possum keels over in a planted row; she insists she is dead. Year 1 there's no bubble (rulings R5): tap,
//             her line, the joeys wave. Once bugs are unlocked her joeys herd them off that row while she rests.
//   heat      skunks under the sail you raised: "I did the right thing, and the world noticed". Lower the sail on them
//             (or sound three foghorns) and the corner is skunked for a week.
// Nothing here drops the speed; Skip stops at each delight (its event carries pin: true).
//
// State: s.mischief = { pin: { id, x, y, z, label, until1x } | null (the ✦, events.js), visit: { id, x, z, day, ... } |
//   null (the one visitor on screen besides Pamela), met: { [id]: { y, n } }, coats: [coat ids you've met], clips: [],
//   skunkedUntil (day), iou, look: { id, x, y, z, day } | null (the swarm on the scarecrow), porch: { day, kind } | null,
//   pamela: { visit: { spot, row, x, z, day, days, choice, drift } | null, goatDays: { [row]: n }, escapes (this year),
//   fullUntil (day), shawl (this year: she ate it) } }.
// Out-events: { type: 'mischief/look', id, x, z } (a ✦ tap: the visitor's one animation), { type: 'mischief/leave', id, x, z,
//   why }, { type: 'mischief/whistle', x, z }, { type: 'mischief/startle', x, z }, plus toasts and dialogue.
// Exports: startle(s, ctx, cause), brambleGrazed(s, r), priceCut(s, r), whoToExpect(s, f), botChoice(card, s, P).
export { startle } from "./startle.js";
export { brambleGrazed, priceCut, whoToExpect, botChoice } from "./reads.js";
import { own } from "../util.js";
import { catalogue, fireNow, slotNear } from "../events.js";
import { quietForChatter } from "../story.js";
import { tipDue, tipDoze } from "../giant.js";
import { find } from "../pokes.js";
import { MISCHIEF_LINES as ML } from "../lines-mischief.js";
import type { SimModule, State, Ctx, DelightLook } from "../types.js";
import type { Mischief } from "../state.js";
import { M, endVisit, grows, toast, u } from "./ctx.js";
import { EVENTS } from "./events.js";
import { kelpDue, otterKelp } from "./kelp.js";
import { pamelaChoose, pamelaDay } from "./pamela.js";
import { possumAnswer, shield } from "./possum.js";
import { sealDay } from "./seal.js";
import { startle } from "./startle.js";

// ------------------------------------------------------------ the module
const fresh0 = (): Mischief => ({
  pin: null,
  visit: null,
  met: {},
  coats: [],
  clips: [],
  skunkedUntil: 0,
  iou: 0,
  look: null,
  porch: null,
  pamela: { visit: null, goatDays: {}, escapes: 0, fullUntil: 0, shawl: false },
});
const fail = (reason: string) => ({ ok: false as const, reason });
export default {
  id: "mischief",
  events: EVENTS,
  init(s: State) {
    s.mischief = fresh0();
  },
  newYear(s: State) {
    const m = (s.mischief ||= fresh0());
    Object.assign(m, {
      pin: null,
      visit: null,
      look: null,
      porch: null,
      skunkedUntil: 0,
    });
    Object.assign(m.pamela, {
      visit: null,
      escapes: 0,
      fullUntil: 0,
      shawl: false,
    });
    // a bramble row that was bought is no longer bramble: its goat-days are spent
    for (const r of Object.keys(m.pamela.goatDays))
      if (s.patch?.rows?.[Number(r)]?.open) delete m.pamela.goatDays[r];
  },
  phase(s, _ctx, from) {
    if (from !== "grow" || !s.mischief) return;
    s.mischief.visit = null;
    s.mischief.look = null;
    s.mischief.pamela.visit = null; // the summer's visitors go home
  },
  dayStart(s: State, ctx: Ctx) {
    const m = s.mischief;
    if (!m || !grows(s)) return;
    m.look ??= null;
    m.porch ??= null;
    const v = m.visit;
    if (v?.id === "seal_haulout") sealDay(s, ctx, v);
    else if (v?.id === "possum_nap") {
      shield(s, ctx);
      if (v.until != null && s.clock.day >= v.until)
        endVisit(s, ctx, "rested", ML.possum.leave);
    } else if (
      v?.id === "skunk_shade" &&
      !s.weather.heat &&
      s.weather.f >= M.skunks.f
    )
      endVisit(s, ctx, "cool", ML.skunks.leave);
    else if (
      (v?.id === "biscuit_dig" || v?.id === "otter_look") &&
      v.until != null &&
      s.clock.day >= v.until
    )
      endVisit(s, ctx, "looked");
    pamelaDay(s, ctx);
    if (m.porch && s.clock.day >= m.porch.day) {
      const p = m.porch;
      m.porch = null;
      toast(ctx, p.tin ? ML.dig.porch : ML.dig.porchLater, "sparkle", "event");
      if (p.tin) find(s, ctx, "porch");
    }
    // a tip joins the queue only on a morning that is quiet now (no lesson due, nothing waiting), so it shows today and never
    // sits in the queue holding back a toast-only lesson (the honey) or a slot's window
    const tipOk = !slotNear(s) && quietForChatter(s, ctx);
    if (tipOk && tipDue(s))
      ctx.moment({
        id: "moss_tip",
        kind: "tip",
        handler: "mossTip",
        maxWaitDays: 0,
      });
    else if (
      tipOk &&
      s.giant?.tipPending &&
      s.clock.day >= s.giant.tipPending.day
    )
      ctx.moment({
        id: "moss_doze",
        kind: "tip",
        handler: "mossDoze",
        maxWaitDays: 0,
      });
    if (kelpDue(s))
      ctx.moment({
        id: "otter_kelp",
        kind: "delight",
        handler: "otterKelp",
        maxWaitDays: 30,
        stop: true,
      });
  },
  moments: {
    mossTip: {
      run(s, ctx) {
        if (tipDue(s)) fireNow(s, ctx, "moss_tip");
      },
    },
    mossDoze: {
      run(s, ctx) {
        tipDoze(s, ctx);
      },
    },
    otterKelp: {
      run: otterKelp,
      drop(s, ctx) {
        if (grows(s)) otterKelp(s, ctx);
      },
    },
  },
  after: {
    // lowering the sail on the skunks startles them; three foghorns (track D's lighthouse poke) startle everybody
    "giant/shade": (s, _a, _res, ctx) => {
      if (!s.giant?.shade) startle(s, ctx, "sail");
    },
    "world/poke": (s, a, _res, ctx) => {
      if (a.id === "lighthouse" && (a.burst ?? 1) >= 3)
        startle(s, ctx, "foghorn");
    },
  },
  actions: {
    // The ✦ tap (ui/mischief.js): the visitor plays its one animation and says its line, or opens its bubble. Returns where
    // to look ({ at, fit }) and what to show (caption, or the id of a dialogue line to wait for).
    "mischief/tap": (s, _a, ctx) => {
      const pin = s.mischief?.pin;
      if (!pin) return fail("nothing there any more");
      const ev = catalogue(ctx.modules).find((e) => e.id === pin.id);
      s.mischief.pin = null;
      ctx.emit({ type: "mischief/look", id: pin.id, x: pin.x, z: pin.z });
      const r: DelightLook = ev?.look?.(s, ctx, pin) ?? {};
      return {
        ok: true,
        id: pin.id,
        at: { x: pin.x, y: pin.y, z: pin.z },
        fit: own(M.look, pin.id) ?? M.look.fit,
        caption: r.caption ?? null,
        dialog: r.dialog ?? null,
      };
    },
  },
  cards: {
    mischief(s, card, choice, ctx) {
      if (card.data.kind === "pamela") pamelaChoose(s, ctx, choice);
      else if (card.data.kind === "possum") possumAnswer(s, ctx, choice);
      return undefined;
    },
  },
  // Bots tap a share of the ✦ pins (P.mischief.taps, keyed so a replay taps the same ones); their bubbles are answered by
  // botChoice through each policy's answer (bots.js).
  bot(s, _ctx, P) {
    const pin = s.mischief?.pin,
      taps = P.mischief?.taps ?? 0;
    if (pin && taps > 0 && !s.story.cards.length && u(s, "tap", pin.id) < taps)
      return { type: "mischief/tap" };
  },
} satisfies SimModule;
export { EVENTS as DELIGHTS };
export const isVisiting = (s: State, id: string | undefined) =>
  s.mischief?.visit?.id === id ||
  (id === "pamela" && !!s.mischief?.pamela?.visit);
