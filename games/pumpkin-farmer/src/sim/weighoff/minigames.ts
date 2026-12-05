// The minigames' results: the UI plays them, bots pass skill.
import { T } from "../tuning.js";
import { chance } from "../rng.js";
import { line } from "../story.js";
import * as giant from "../giant.js";
import type { State, Ctx } from "../types.js";
import type {
  Grade,
  LiftResult,
  WatchResult,
  WeighoffStepOf,
} from "../state.js";
import { L, LF, NW } from "./ctx.js";
import { mainPlant, say } from "./speech.js";

// ------------------------------------------------------------ the minigames' results (the UI plays them; bots pass skill)
export function resolveWatch(
  s: State,
  ctx: Ctx,
  st: WeighoffStepOf<"watch">,
  hits: Set<number>,
): WatchResult {
  const p = mainPlant(s);
  const caught = st.pairs.map((pr) => !!pr.auto || hits.has(pr.k));
  const misses = caught.filter((c) => !c).length;
  const scratches = Math.max(0, misses - NW.free),
    mustache = misses >= NW.mustache;
  if (p && scratches) giant.addScar(s, p, "heist", scratches);
  if (p && mustache) giant.markMustache(s, p);
  const result = { caught, misses, scratches, mustache };
  st.done = true;
  st.result = result;
  const t = mustache
    ? L.watch.mustache
    : scratches
      ? L.watch.scratches
      : L.watch.clean;
  say(
    ctx,
    mustache ? "gran" : "moss",
    line(s, t, { name: p?.name || "her", n: scratches }),
  );
  ctx.goalDone("watch");
  ctx.emit({ type: "weighoff/watched", misses, scratches, mustache });
  return result;
}
const asGrade = (g: unknown): Grade =>
  g === "perfect" || g === "good" ? g : "wobble";
export function resolveLift(
  s: State,
  ctx: Ctx,
  st: WeighoffStepOf<"lift">,
  beats: readonly Grade[] | null,
): LiftResult {
  const p = giant.plantOf(s, st.plot),
    r = ctx.rng("misc");
  let grades: Grade[],
    scuff = false,
    crack = false,
    cavity = false;
  if (st.auto) {
    grades = Array<Grade>(LF.beats).fill("perfect");
    if (chance(r, LF.autoRisk)) {
      crack = true;
      cavity = chance(r, LF.cavityShare);
    }
  } else {
    grades = Array.from({ length: st.beats }, (_, k) => asGrade(beats?.[k]));
    const wobbles = grades.filter((g) => g === "wobble").length;
    scuff = wobbles >= LF.scuffAt;
    for (let k = LF.scuffAt; k < wobbles; k++)
      if (!crack && chance(r, LF.crackChance)) {
        crack = true;
        cavity = chance(r, LF.cavityShare);
      }
  }
  if (p && scuff) giant.addScar(s, p, "scuff", 1);
  if (p && crack) {
    giant.addScar(s, p, "crack", T.giant.split.crackScars);
    p.liftCrack = true;
    p.liftCavity = cavity;
  }
  const perfect = grades.every((g) => g === "perfect");
  const result = { grades, scuff, crack, perfect };
  st.done = true;
  st.result = result;
  const t = crack
    ? L.heave.crack
    : scuff
      ? L.heave.scuff
      : perfect
        ? L.heave.perfect
        : L.heave.good;
  ctx.emit({
    type: "toast",
    text: t,
    cls: crack ? "bad" : scuff ? "warn" : "good",
    icon: "scale",
  });
  ctx.goalDone("heave");
  ctx.emit({ type: "weighoff/heaved", plot: st.plot, grades, scuff, crack });
  return result;
}
