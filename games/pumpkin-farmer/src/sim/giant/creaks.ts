// Creaks and splits: two-stage, always telegraphed.
import { T } from "../tuning.js";
import { WEIGHOFF, secondsPerDay } from "../calendar.js";
import { next, chance } from "../rng.js";
import { own } from "../util.js";
import { LINES, line } from "../story.js";
import { CL } from "../lines-giant.js";
import type { State, Ctx } from "../types.js";
import type { GiantPlant } from "../state.js";
import { D, GL, GT, type Fruiting } from "./ctx.js";
import { alive } from "./plants.js";
import { fileReceipt } from "./receipts.js";
import { secretMul } from "./rituals.js";
import { addScar } from "./weight.js";

// ------------------------------------------------------------ creaks and splits (two-stage, always telegraphed)
export function startCreak(
  s: State,
  ctx: Ctx,
  p: GiantPlant,
  d: number,
  practice = false,
  soft = false,
) {
  p.creaking = true;
  p.creakDays = 0;
  p.practice = practice;
  if (soft) p.softSpot = true;
  p.creaks.push({ day: d, end: null, outcome: null, practice, soft });
  ctx.emit({ type: "giant/creak", plot: p.plot, practice, soft });
  ctx.alert("creak", { kind: "creak", cls: "warn", speaker: "moss" }); // the UI announces it (giant/creak)
  if (p.plot === 1 && !soft)
    fileReceipt(s, ctx, { which: "cull", creaked: true }); // [C] Vance's receipt: her first creak
}
export function endCreak(p: GiantPlant, d: number, outcome: string) {
  p.creaking = false;
  p.practice = false;
  p.softSpot = false;
  const c = p.creaks.at(-1);
  if (c && !c.outcome) {
    c.end = d;
    c.outcome = outcome;
  }
}
function heal(s: State, ctx: Ctx, p: GiantPlant, d: number) {
  const practice = p.practice,
    g = s.giant;
  endCreak(p, d, "healed");
  ctx.emit({ type: "giant/heal", plot: p.plot });
  // [C] the dial's receipt rides the heal itself (rulings R9: at the visible event, no extra window)
  const dial =
    !practice && (s.unlocks.dial || s.clock.year > 1)
      ? (own(CL.heal, g.regime) ?? null)
      : null;
  ctx.emit({
    type: "toast",
    text: line(s, practice ? GL.practiceHealed : dial || GL.healed, {
      name: p.name || "She",
    }),
    cls: "good",
  });
  ctx.goalDone("creak");
}
function split(s: State, ctx: Ctx, p: Fruiting, d: number) {
  const rng = ctx.rng("giant"),
    blow = chance(rng, GT.split.blowout),
    t = d - p.setDay;
  endCreak(p, d, "split");
  p.split = blow ? "blowout" : "crack";
  p.splitDay = d;
  if (blow) {
    p.seedsOk = t >= GT.split.seedsAfter;
  } else {
    p.cracked = true;
    addScar(s, p, "crack", GT.split.crackScars);
  }
  ctx.emit({ type: "giant/split", plot: p.plot, kind: p.split });
  ctx.say("moss", [blow ? GL.blowout : GL.crack]);
  if (d >= D("Aug 15"))
    ctx.story("heartbreak", LINES.crier.heartbreak.score, {
      NAME: (p.name || "her").toUpperCase(),
      N: WEIGHOFF - d,
      blowout: blow,
    });
  ctx.goalLapse("creak", false); // not a "Done": Old Moss has the words
}
export function creakStep(
  s: State,
  ctx: Ctx,
  p: GiantPlant,
  d: number,
  st: number,
  ratio: number,
) {
  const rng = ctx.rng("giant"),
    C = GT.creak;
  if (!alive(p) || p.split) return;
  if (p.creaking) {
    p.creakDays++;
    const x = Math.min(1, st);
    let pSplit = C.split[0] + C.split[1] * x,
      pHeal = C.heal[0] - C.heal[1] * x;
    if (p.practice) {
      pSplit = 0;
      pHeal =
        p.creakDays >= GT.practice.maxDays
          ? 1
          : Math.max(pHeal, GT.practice.heal);
    }
    // year 1: the first creak is a lesson; it cannot split before Old Moss has explained creaks
    if (s.clock.year === 1 && s.story.beats["giant.creak"] === undefined)
      pSplit = 0;
    const u = next(rng);
    if (u < pSplit) split(s, ctx, p, d);
    else if (u < pSplit + pHeal) heal(s, ctx, p, d);
    return;
  }
  if (d - p.setDay < C.fromT) return;
  if (s.clock.year === 1 && s.story.beats["giant.shade"] === undefined) return; // year 1: one new system at a time
  const u = next(rng);
  // year 1: Old Moss explains the first creak the morning after it starts, so it starts only when that lesson keeps
  // the 25 s intro gap (a creak the night after the shade intro or the kelp wash-up would stack two lessons)
  if (
    s.clock.year === 1 &&
    s.story.beats["giant.creak"] === undefined &&
    !creakLessonFits(s, d)
  )
    return;
  if (u < C.base * ratio * ratio * st * secretMul(s, p, "creak"))
    startCreak(s, ctx, p, d);
}

// Tonight's creak would be explained tomorrow morning: is that an intro gap after the last intro, and clear of the kelp?
function creakLessonFits(s: State, d: number) {
  const last = s.story.lastIntro1x,
    chat = s.story.lastChatter1x,
    kelp = s.events.last.kelp,
    at = s.clock.clock1x + secondsPerDay(d);
  if (last != null && at - last < T.story.introGap1x - 1e-9) return false;
  if (chat != null && at - chat < T.story.chatterGap1x) return false; // a tip or the honey toast just now
  return !(
    kelp &&
    kelp.y === s.clock.year &&
    at - kelp.t < T.story.chatterGap1x
  );
}
