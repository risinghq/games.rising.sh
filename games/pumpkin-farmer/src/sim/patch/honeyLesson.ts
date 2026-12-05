// The honey lesson and the honey week.
import { round3, fill } from "../util.js";
import type { State, Ctx } from "../types.js";
import { D, HV, P, STALE_GOALS, SY, grows } from "./ctx.js";
import { bState, y1 } from "./lessonState.js";
import { PATCH_LINES as LINES } from "./lines.js";

export function honeyLesson(s: State, ctx: Ctx) {
  if (s.unlocks.hives) return;
  ctx.unlock("hives");
  bState(s).honeyLast = s.clock.day;
  s.patch.honeyReady = Math.max(
    s.patch.honeyReady,
    s.patch.hives * P.hives.cap,
  );
  ctx.emit({
    type: "toast",
    text: LINES.toast.honeyIntro,
    cls: "good",
    icon: "hives",
  });
  ctx.emit({ type: "patch/focus", x: -4.8, z: -16, zoom: 1.6 });
  ctx.emit({ type: "sound", name: "buzz" });
  // (never over a live lesson's goal, a creak's say: the jars' pin teaches it anyway)
  const g = s.story.goal;
  if (!g || STALE_GOALS.has(g.id))
    ctx.goal("honey", null, {
      kind: "pin",
      id: "honey",
      x: -4.8,
      z: -16,
      zoom: 1.6,
    });
}
/** The honey pin: the lesson's goal; from year 2, at most once a week (rulings R4). Year 1 after the lesson Gran shelves it. */
export function honeyPinDue(s: State) {
  if (!(s.patch.honeyReady >= 1)) return false;
  if (s.story.goal?.id === "honey") return true;
  if (s.clock.year === 1) return false;
  const last = s.patch.b?.honeyLast;
  return last == null || s.clock.day - last >= HV.pinEvery;
}
// Honey after its lesson (rulings R4): year 1, Gran shelves the week's jars herself, one toast; years 2+ the pin asks weekly.
export function honeyWeek(s: State, ctx: Ctx) {
  const b = bState(s),
    pa = s.patch,
    d = s.clock.day;
  if (y1(s) && grows(s) && !s.unlocks.hives && !b.honey && d >= D(SY.honey)) {
    b.honey = true;
    ctx.moment({
      id: "honey:lesson",
      kind: "lesson",
      prio: HV.lessonPrio,
      maxWaitDays: HV.lessonWait,
      handler: "honeyLesson",
    });
  }
  if (y1(s) && s.unlocks.hives) b.honeyLast ??= d; // (a save from before the weekly shelving: it starts today)
  if (
    !y1(s) ||
    !s.unlocks.hives ||
    s.story.goal?.id === "honey" ||
    b.honeyLast == null ||
    d - b.honeyLast < HV.shelveEvery
  )
    return;
  b.honeyLast = d;
  const jars = Math.floor(pa.honeyReady);
  if (jars < 1) return;
  pa.honeyReady = round3(pa.honeyReady - jars);
  pa.honeyJars += jars;
  pa.honeyTotal += jars;
  ctx.moment({
    id: `honey:${d}`,
    kind: "toast",
    toast: {
      text: fill(LINES.honey.shelved, { n: jars, s: jars === 1 ? "" : "s" }),
      icon: "hives",
      cls: "good",
    },
  });
}
