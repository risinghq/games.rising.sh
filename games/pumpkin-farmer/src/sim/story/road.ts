// The Road: what is next (plan §3.6).
import { T } from "../tuning.js";
import { fill, own } from "../util.js";
import { weekends, WEIGHOFF } from "../calendar.js";
import {
  ROAD,
  ROAD_STOPS,
  type DatedStop,
  type RoadStop,
} from "../road-lines.js";
import type { State, Ctx } from "../types.js";
import { atDay, beatsOfYear } from "./beats.js";

// ------------------------------------------------------------ [foundation] the Road: what's next (plan §3.6)
// road(s, ctx): this year's stops in date order, [{ id, kind: 'beat' | 'sow' | 'weekend' | 'weighoff', day, est, done,
// title, why?, icon }]. Beats are stops when they carry road: { title, why, icon } (or ROAD[id] in road-lines.js); their day is
// `at` (a date or a function of the state), else est(s), else null (shown last, "soon"). Planned rows' sowing days, the
// October weekends and the weigh-off are stops too. A stop's title is a template: {r} row, {w} weekend.
export function road(s: State, ctx: Ctx) {
  const d = s.clock.day,
    out: RoadStop[] = [];
  for (const b of beatsOfYear(ctx.modules, s.clock.year)) {
    const meta = b.road ?? own(ROAD, b.id);
    if (!meta) continue;
    let day = atDay(s, b),
      est = false;
    if (day == null && b.est) {
      day = b.est(s) ?? null;
      est = day != null;
    }
    out.push({
      id: b.id,
      kind: "beat",
      day,
      est,
      done: s.story.beats[b.id] !== undefined,
      title: meta.title,
      why: meta.why ?? null,
      icon: meta.icon,
    });
  }
  s.patch.rows.forEach((r, i) => {
    // a scheduled row, or one that went in this morning (patch.dayStart sows scheduled rows before story.dayStart)
    const day = r.plan
      ? r.plan.day
      : r.plantedDay === d && s.clock.phase === "grow"
        ? d
        : null;
    if (day == null) return;
    out.push({
      id: `sow:${i}`,
      kind: "sow",
      day,
      est: false,
      done: !r.plan,
      row: i,
      title: fill(ROAD_STOPS.sow.title, { r: i + 1 }),
      why: null,
      icon: ROAD_STOPS.sow.icon,
    });
  });
  for (const w of weekends())
    out.push({
      id: `wk:${w.id}`,
      kind: "weekend",
      day: w.sat,
      est: false,
      done: d > w.sun || s.clock.phase === "weighoff",
      title: fill(ROAD_STOPS.weekend.title, { w: w.id }),
      why: null,
      icon: ROAD_STOPS.weekend.icon,
    });
  out.push({
    id: "weighoff",
    kind: "weighoff",
    day: WEIGHOFF,
    est: false,
    done: d > WEIGHOFF || ["halloween", "winter"].includes(s.clock.phase),
    title: ROAD_STOPS.weighoff.title,
    why: null,
    icon: ROAD_STOPS.weighoff.icon,
  });
  return out.sort((a, b) => (a.day ?? 1e9) - (b.day ?? 1e9)); // stable: same-day stops keep their order
}
// The next stop not yet reached: the Next-stop chip's subject and its ⏭ target (dispatch clock/skip { to: stop.day }).
export function nextStop(s: State, ctx: Ctx) {
  const d = s.clock.day;
  return (
    road(s, ctx).find(
      (x): x is DatedStop => !x.done && x.day != null && x.day >= d,
    ) ?? null
  );
}
// A planned row went in this morning: the Road's stop is reached (Skip stops on it, game.js).
export function roadReached(s: State, ctx: Ctx) {
  if (
    s.clock.phase !== "grow" ||
    !s.patch.rows.some((r) => r.plantedDay === s.clock.day)
  )
    return;
  for (const x of road(s, ctx))
    if (x.kind === "sow" && x.day === s.clock.day)
      ctx.emit({ type: "road", id: x.id, day: x.day });
}

// quiet(s, ctx): a quiet day the clock may hurry through (plan §2.3; the setting is off by default, rulings R10). Nothing
// on screen or waiting (no goal, dialogue, card, close-up, queued moment or active pin), no alert since yesterday, and no
// beat or Road stop due within T.road.quiet.lookahead days. The UI adds its own checks (no open sheet, no live pin).
export function quiet(s: State, ctx: Ctx) {
  const c = s.clock,
    st = s.story,
    d = c.day,
    la = T.road.quiet.lookahead;
  if (
    c.phase !== "grow" ||
    c.hands ||
    st.goal ||
    st.dialog.length ||
    st.cards.length ||
    st.moments.length
  )
    return false;
  if (s.events.active.length || s.mischief.pin || s.mischief.visit)
    return false;
  for (const a of Object.values(st.alerts))
    if (a[0] === c.year && d - a[1] <= 1) return false;
  for (const b of beatsOfYear(ctx.modules, c.year)) {
    if (st.beats[b.id] !== undefined) continue;
    const t = atDay(s, b);
    if ((t != null && t <= d + la) || b.when(s, ctx) || b.soon?.(s, ctx))
      return false;
  }
  const r = st.receipts[0];
  if (r && r.due <= d + la) return false;
  return !road(s, ctx).some((x) => !x.done && x.day != null && x.day <= d + la);
}
