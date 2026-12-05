// The ctx modules receive, and alerts (only threats drop the speed).
import { T } from "../tuning.js";
import cal from "../calendar.js";
import * as layout from "../layout.js";
import { makeRng } from "../rng.js";
import { hash32 } from "../util.js";
import { NS, MODULES } from "../modules.js";
import * as story from "../story.js";
import { money } from "../economy.js";
import type { OutEvent, State, Ctx, AlertOpts } from "../types.js";
import { stopsSkip } from "./core.js";
import { setPhase } from "./phases.js";

// ------------------------------------------------------------ ctx
export function makeCtx(s: State, out: OutEvent[] = []): Ctx {
  const ctx: Ctx = {
    T,
    cal,
    layout,
    modules: MODULES,
    out,
    rng: (name) =>
      s.rng[name] ||
      (s.rng[name] = makeRng(hash32(s.seed, s.clock.year, name))),
    emit: (ev) => {
      out.push(ev);
      if (s.clock.speed > 4 && stopsSkip(ev)) s.clock.speed = 1;
    },
    say: (speaker, lines, opts) => story.say(s, ctx, speaker, lines, opts),
    card: (c) => story.card(s, ctx, c),
    goal: (id, text, target, opts) =>
      story.goal(s, ctx, id, text, target, opts),
    goalDone: (id) => story.goalDone(s, ctx, id),
    goalLapse: (id, line) => story.goalLapse(s, ctx, id, line),
    story: (id, score, vars) => story.log(s, ctx, id, score, vars),
    money: (delta, cat) => money(s, ctx, delta, cat),
    unlock: (flag) => {
      if (!s.unlocks[flag]) {
        s.unlocks[flag] = true;
        out.push({ type: "unlock", flag });
      }
    },
    mod: (id) => NS[id],
    // additions to the §3.3 list: templated lines, alerts (auto-slow), phase changes, scripted-intro spacing
    line: (str, vars) => story.line(s, str, vars),
    alert: (id, opts) => alert(s, ctx, id, opts),
    setPhase: (to) => setPhase(s, ctx, to),
    markIntro: () => story.markIntro(s),
    // [foundation] the growing-year helpers (story.js): the moments queue, receipts, stamps, no-repeat line picks
    moment: (m) => story.moment(s, ctx, m),
    receipt: (r) => story.receipt(s, r),
    stamp: (id) => story.stamp(s, ctx, id),
    fresh: (key, list, rng = "chatter") =>
      story.fresh(s, typeof rng === "string" ? ctx.rng(rng) : rng, key, list),
  };
  return ctx;
}

// An alert (thirsty patch, bugs, creak, heat-wave forecast, kelp, swarm) is news with a sound. Only a threat drops the speed
// to 1x so the player can react (plan §2.3): T.clock.threats lists them (a heat warning, a creak, the year's first bug
// cluster, the first THIRSTY of a dry spell...); tinLow, honeyFull, kelp and the rest keep the speed. An alert may say
// { threat: true | false } itself, and { calm: true } never slows. Settings can turn the slow-down off for creaks.
const THREATS: Record<string, number | "year" | undefined> = T.clock.threats;
function isThreat(s: State, id: string, opts: AlertOpts = {}) {
  if (opts.calm) return false;
  if (opts.threat != null) return !!opts.threat;
  const rule = THREATS[opts.kind === "creak" ? "creak" : id];
  if (rule == null) return false;
  if (rule === 0) return true;
  const last = s.story.alerts[id];
  if (!last || last[0] !== s.clock.year) return true;
  return rule !== "year" && s.clock.day - last[1] >= rule;
}
function alert(s: State, ctx: Ctx, id: string, opts: AlertOpts = {}) {
  const threat = isThreat(s, id, opts);
  ctx.emit({ type: "alert", id, ...opts, threat });
  s.story.alerts[id] = [s.clock.year, s.clock.day];
  const creak = opts.kind === "creak" || id === "creak";
  if (threat && s.clock.speed > 1 && !(creak && !s.prefs.autoSlowCreaks))
    s.clock.speed = 1;
}
