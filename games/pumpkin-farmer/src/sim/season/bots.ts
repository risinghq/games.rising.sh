// Bots: the attention models (design §14).
import { isSaturday } from "../calendar.js";
import { hired } from "../economy.js";
import { isActive, getActive } from "../events.js";
import * as patch from "../patch.js";
import type { State, Policy } from "../types.js";
import type { Action } from "../action.js";
import type { SeasonFarmer } from "../state.js";
import { frontFamily, queueReady } from "./checkout.js";
import { openWants } from "./crowd.js";
import {
  CAT,
  LARGE,
  S,
  TPS,
  atStand,
  isWeekend,
  sec,
  u01,
  vt,
  weekendIndex,
  weekendNow,
} from "./ctx.js";
import { answering } from "./family.js";
import { frontRestockRow, restockRow } from "./farmer.js";

// ------------------------------------------------------------ bots: the attention models (design §14)
// attentive: instant and unlimited; realistic (the balanced bot): 1.5-4 s to react, <= 25 actions/min; novice: rings up
// at half pace and answers 40% of bubbles late; lazy (idle): never taps on weekends. Decisions are keyed noise, never a
// stream, and timings come from state, so a saved game replays exactly.
const modeOf = (P: Policy) =>
  P.season ||
  (P.name === "novice" ? "novice" : P.name === "idle" ? "lazy" : "realistic");
// keyed reaction time: has the player noticed something that started at `since`?
const REACT = {
  novice: S.bot.novice.react.map(sec),
  realistic: S.bot.realistic.react.map(sec),
};
function reacted(s: State, mode: string, id: string, since: number) {
  if (mode === "attentive") return true;
  const [a = 0, b = 0] = mode === "novice" ? REACT.novice : REACT.realistic;
  return (
    s.clock.minute - since >=
    a + u01(s.seed, s.clock.year, s.clock.day, id, "react") * (b - a)
  );
}
function hasTask(F: SeasonFarmer, k: string) {
  for (const t of F.tasks) if (t.k === k) return true;
  return false;
}
function hasTaskEv(F: SeasonFarmer, ev: string) {
  for (const t of F.tasks) if (t.ev === ev) return true;
  return false;
}
function goingToStand(F: SeasonFarmer) {
  for (const t of F.tasks) if (t.k === "go" && t.to === "stand") return true;
  return false;
}
function busyHands(s: State, mode: string) {
  // the realistic player's <= 25 actions a minute
  if (mode !== "realistic") return false;
  const se = s.season,
    m = s.clock.minute,
    B = S.bot.realistic,
    win = sec(B.window);
  let recent = 0;
  for (let i = se.acts.length - 1; i >= 0; i--) {
    const t = se.acts[i] ?? 0;
    if (m - t >= win) break;
    if (t <= m) recent++;
  }
  return recent >= B.perWindow;
}
// 1. the line comes first: ring up, or hurry back when it builds
function botLine(s: State, mode: string): Action | null {
  const se = s.season,
    F = se.farmer,
    m = s.clock.minute,
    B = S.bot,
    Q = se.queue.length,
    front = frontFamily(s);
  if (front && atStand(s) && queueReady(s)) {
    if (mode === "attentive" && (Q >= 2 || front.wait >= B.attentive.serveWait))
      return RING_UP;
    if (
      mode === "realistic" &&
      (Q >= 2 || reacted(s, mode, `q${front.id}`, m - front.wait))
    )
      return RING_UP;
    if (
      mode === "novice" &&
      m - se.you.last >= sec(B.novice.serveEvery) &&
      reacted(s, mode, `q${front.id}`, m - front.wait)
    )
      return RING_UP;
  }
  const away = F.at !== "stand" || F.tasks.length > 0;
  const urgent =
    Q >= 2 ||
    (Q === 1 &&
      mode === "attentive" &&
      front?.state === "queue" &&
      front.pat - front.wait < 24);
  if (
    away &&
    urgent &&
    !goingToStand(F) &&
    reacted(s, mode, `back${front?.id}`, m - (front?.wait ?? 0))
  )
    return { type: "season/go", to: "stand" };
  return null;
}
// 3. a [?] bubble: fetch it from the barn, else suggest something that's in the field
function botBubble(s: State, mode: string): Action | null {
  const se = s.season;
  for (const f of se.families) {
    if (f.state !== "want" || f.bubble?.kind !== "want" || answering(s, f))
      continue;
    if (
      mode === "novice" &&
      u01(s.seed, s.clock.year, s.clock.day, f.id, "nb") >= S.bot.novice.bubbles
    )
      continue;
    if (!reacted(s, mode, `b${f.id}`, f.bubble.t0)) continue;
    const w = openWants(f)[0];
    if (w && patch.barnStock(s, w.v))
      return { type: "season/answer", id: f.id, choice: "fetch" };
    for (const v of BOT_SUBS)
      if (
        (w?.kid
          ? v === "mini" || v === "warty" || v === "white"
          : vt(v).large) &&
        patch.rowsWithPrime(s, v).length
      )
        return { type: "season/answer", id: f.id, choice: v };
  }
  return null;
}
// 4. traffic: open the beach when the road backs up (Gran too when it's bad; she comes back when it clears)
function botTraffic(s: State, mode: string): Action | null {
  const se = s.season,
    B = S.bot,
    Q = se.queue.length;
  if (hasTask(se.farmer, "lever")) return null;
  if (
    !se.parking.beachOpen &&
    (se.road.q >= B.roadAt ||
      (s.weather.heat && se.parking.used >= se.parking.cap - 2)) &&
    reacted(s, mode, "beach", s.clock.minute - se.road.q * 4)
  )
    return { type: "season/lever", id: "beach", on: true };
  // Gran on traffic means nobody else rings up: only a player who can keep the till going alone sends her
  if (
    mode === "attentive" &&
    se.parking.beachOpen &&
    se.road.q >= B.roadAt * 2 &&
    !se.gran.direct
  )
    return { type: "season/lever", id: "gran", on: true };
  if (se.gran.direct && se.road.q === 0 && Q >= 3)
    return { type: "season/lever", id: "gran", on: false };
  return null;
}
// the realistic player's restock slot for the day, keyed noise kept for the day: it was a hash every minute
const RS: { seed: number | null; y: number; d: number; slot: number } = {
  seed: null,
  y: 0,
  d: -1,
  slot: 0,
};
const LOOK = Math.max(1, Math.round(TPS / 2)); // a person looks up twice a second (bots.js tickStep)
const ROWS_A = sec(S.bot.attentive.rows),
  ROWS_R = Math.max(1, Math.round(sec(S.bot.realistic.rows) / LOOK));
function restockSlot(s: State) {
  const y = s.clock.year,
    d = s.clock.day;
  if (RS.seed !== s.seed || RS.y !== y || RS.d !== d)
    Object.assign(RS, {
      seed: s.seed,
      y,
      d,
      slot: Math.floor(u01(s.seed, y, d, "rs") * ROWS_R),
    });
  return RS.slot;
}
// 6.-8. the errands: Pamela, a thin front row, strays, events worth a trip
function botErrands(s: State, mode: string): Action | null {
  const se = s.season,
    F = se.farmer,
    m = s.clock.minute,
    B = S.bot;
  if (
    se.goat &&
    !hasTaskEv(F, "goat") &&
    reacted(s, mode, "goat", m - se.goat.t)
  )
    return { type: "season/chase", id: "goat" };
  // restock: the attentive player checks the rows every second, the realistic one every ~3 s (a keyed slot as wide as
  // the realistic bot's look, so each slot holds exactly one look)
  const look =
    mode === "attentive"
      ? m % ROWS_A === 0
      : Math.floor((m % (ROWS_R * LOOK)) / LOOK) === restockSlot(s);
  if (
    (s.unlocks.restock || s.clock.year > 1) &&
    look &&
    !hasTask(F, "restock") &&
    patch.barnStock(s)
  ) {
    // (a player following Next Up restocks the row the lesson names, however full it is, as with the strays' lesson)
    const lesson = s.story.goal?.id === "restock",
      r = lesson ? frontRestockRow(s) : restockRow(s);
    if (r != null && (lesson || patch.fullness(s, r) < B.restockBelow))
      return { type: "season/restock", row: r };
  }
  if (
    se.wagons.strays.length &&
    !hasTask(F, "stray") &&
    (se.wagons.free <= B.strayAt || se.wagons.strays.some((w) => w.lesson))
  )
    return { type: "season/stray" };
  if (s.events.active.length) {
    for (const id of BOT_TRIPS)
      if (
        isActive(s, id) &&
        !hasTaskEv(F, id) &&
        reacted(s, mode, id, m - sec(1))
      )
        return { type: "season/chase", id };
  }
  return null;
}
const RING_UP = Object.freeze({ type: "season/ringUp" });
const BOT_SUBS = [...LARGE, "mini"];
const BOT_TRIPS = ["toddler_giant", "proposal", "dez_wanders"];
// 2. a lost joey
function botJoey(s: State, mode: string, free: boolean): Action | null {
  const j = s.events.active.length ? getActive(s, "lost_joey") : null;
  return j &&
    mode !== "novice" &&
    free &&
    !hasTaskEv(s.season.farmer, "lost_joey") &&
    reacted(s, mode, "joey", (j.data?.bark ?? 0) - sec(3))
    ? { type: "season/chase", id: "lost_joey" }
    : null;
}
function botWants(
  s: State,
  mode: string,
  free: boolean,
  line: boolean,
): Action | null {
  return (s.unlocks.wants || s.clock.year > 1) &&
    !line &&
    free &&
    s.season.census.want
    ? botBubble(s, mode)
    : null;
}
function botLevers(
  s: State,
  P: Policy,
  mode: string,
  free: boolean,
): Action | null {
  // levers: false = never touch them
  return (s.unlocks.route46 || s.clock.year > 1) && free && P.levers !== false
    ? botTraffic(s, mode)
    : null;
}
function botRunaway(s: State, mode: string): Action | null {
  const r = s.season.runaway;
  return r &&
    reacted(s, mode, "run", r.end - sec(CAT.runaway_pumpkin.tapSeconds))
    ? { type: "events/tap", id: "runaway_pumpkin" }
    : null;
}
// 9. back to the stand when the errands are done
function backToStand(s: State, mode: string): Action | null {
  const F = s.season.farmer;
  return !F.tasks.length &&
    F.at !== "stand" &&
    reacted(s, mode, "back", F.since ?? s.clock.minute)
    ? { type: "season/go", to: "stand" }
    : null;
}
export function botAct(s: State, P: Policy): Action | null {
  const mode = modeOf(P),
    staff = !!P.delegate && hired(s, "dez"); // the Operator leaves the till to Dez and works the floor
  if (mode === "lazy" || !weekendNow(s)) return null;
  if (busyHands(s, mode)) return null;
  const se = s.season,
    free = se.farmer.tasks.length < 2,
    line = !staff && se.queue.length >= 2; // stay put when folks are waiting
  const a = staff ? null : botLine(s, mode);
  if (a) return a === RING_UP ? { type: "season/ringUp" } : a;
  // `||`, not `??`: each step's falsy answer falls through, as the old ifs did
  const early = botJoey(s, mode, free) || botWants(s, mode, free, line);
  if (mode === "novice") return early || backToStand(s, mode);
  return (
    early ||
    botLevers(s, P, mode, free) ||
    (free && !line ? botErrands(s, mode) : null) ||
    botRunaway(s, mode) ||
    (staff ? null : backToStand(s, mode))
  );
}
// Plans for tomorrow's morning card (Y2+): Fair prices; the shuttle and radio when Hal calls heat or a big weekend.
export function botPlan(s: State, P: Policy): Action | null {
  // the morning card is a plan made before the gate opens, not weekend attention: the lazy player books what the realistic
  // one does (so the attention comparison measures the day itself); the novice never opens the price board, idle never acts
  if (
    s.clock.year < S.tiers.fromYear ||
    P.name === "idle" ||
    modeOf(P) === "novice"
  )
    return null;
  const t = s.clock.day + 1;
  if (!isWeekend(t)) return null;
  const fc = s.weather.forecast?.find((x) => x.day === t),
    heat = !!fc?.heat;
  const big = weekendIndex(t) >= 2 && isSaturday(t),
    ads = P.marketing !== false;
  const want = {
    tier: "fair",
    shuttle: ads && heat,
    radio: ads && big && s.cash > 1200,
  };
  if (
    s.season.tier === want.tier &&
    !!s.season.shuttlePlan === want.shuttle &&
    !!s.season.radioPlan === want.radio
  )
    return null;
  return { type: "season/plan", ...want };
}
