// The hidden weight, the tape, and the weigh-off slice's view of her.
import { T } from "../tuning.js";
import { WEIGHOFF, weekends } from "../calendar.js";
import { makeRng, gauss } from "../rng.js";
import { round2, hash32 } from "../util.js";
import { has } from "../economy.js";
import * as gen from "../genetics.js";
import type { State, Ctx } from "../types.js";
import type { GiantPlant, GiantScarsBy } from "../state.js";
import { GT } from "./ctx.js";
import { chartOf, fishIn, ottOf } from "./model.js";
import { alive, plants } from "./plants.js";
import { ritualKept, secretOf } from "./rituals.js";

// ------------------------------------------------------------ hidden weight (density) and measuring
export function updateSecret(s: State, p: GiantPlant) {
  const R = GT.rho,
    sec = p.secret,
    n = p.days.set || 1;
  let rho =
    1 +
    R.den * (gen.phenotype(p.genome).den - 3) +
    R.offset +
    (R.kelp * p.days.kelp) / n +
    (R.heavy * p.days.heavy) / n +
    R.sd * sec.rhoZ;
  const se = secretOf(s);
  if (se.effect === "rho" && ritualKept(s, p, se.ritual)) rho += GT.secret.rho;
  sec.rho = Math.round(rho * 10000) / 10000;
  sec.wTrue = round2(p.wc * sec.rho);
}
// The tape: OTT_true x (1 + N(0, 0.6%)) (fancy tape 0.2%), rounded to 0.5"; noise keyed by day so re-measuring the
// same day reads the same and measuring never moves the giant's own dice.
// The error is mostly a slow drift (how you hold the tape this week) plus a little daily jitter, so day-to-day deltas
// read as growth rather than noise while each reading still has the design's 0.6% error.
export function tape(s: State, p: GiantPlant, d = s.clock.day) {
  const z = (
    k: string | number | boolean | null | undefined,
    tag: string | number | boolean | null | undefined,
  ) => gauss(makeRng(hash32(s.seed, s.clock.year, k, p.plot, tag)));
  const w = Math.floor(d / 7),
    f = (d % 7) / 7,
    drift =
      (z(w, "tapeWeek") * (1 - f) + z(w + 1, "tapeWeek") * f) /
      Math.hypot(1 - f, f);
  const noise = has(s, "tape") ? T.shop.tape.noise : GT.ott.noise,
    e = GT.ott.drift * drift + Math.sqrt(1 - GT.ott.drift ** 2) * z(d, "ott");
  const ott = Math.max(
    GT.ott.round,
    Math.round((ottOf(p.wc) * (1 + noise * e)) / GT.ott.round) * GT.ott.round,
  );
  return { ott, est: Math.round(chartOf(ott)) };
}
// ---- the weigh-off slice's view of her (see header)
export const enterable = (s: State) => plants(s).filter((p) => alive(p));
export const publishedEstimate = (s: State, p: GiantPlant = s.giant) =>
  p.est || tape(s, p).est;
export const chartEstimate = (s: State, p: GiantPlant = s.giant) =>
  tape(s, p, WEIGHOFF).est;
export const trueWeight = (s: State, p: GiantPlant = s.giant) =>
  Math.round(p.secret.wTrue);
export const hiddenCavity = (p: GiantPlant) =>
  p.split === "crack" &&
  p.secret.cavityU < (p.treated ? GT.treat.treated : GT.treat.cavity);
export function addScar(
  _s: State,
  p: GiantPlant,
  cause: keyof GiantScarsBy,
  n = 1,
) {
  p.scarsBy[cause] = (p.scarsBy[cause] || 0) + n;
  p.scars += n;
}
export function markMustache(_s: State, p: GiantPlant) {
  p.mustache = true;
}
export function recordResult(
  _s: State,
  p: GiantPlant,
  r: {
    W: number | null;
    place: number | null;
    exhibition: boolean;
    dq: boolean;
    pct: number | null;
    pretty?: number | null;
    fallback?: boolean;
  },
) {
  p.result = { ...r };
}
// [C] telling the Crier fills the first weekends: the buzz is there for W1 (set on the day you tell) and held up through W1's
// close for W2, then it fades like any buzz. More folks early, so have pumpkins for them.
export function crierEffects(s: State) {
  const c = s.giant?.crier,
    C = GT.crier,
    told = !!c?.told,
    early = s.clock.day < (weekends()[C.buzzWeekends - 1]?.sun ?? Infinity);
  return {
    told,
    est: c?.est ?? null,
    buzzFloor: told && early ? C.buzz : 0,
    gawkMul: told ? 1 + C.gawk : 1,
    gawkSat: C.gawkSat,
    gawkEst: C.gawkEst,
    heist: told ? C.heist : 0,
  };
}
export const heistInterest = (s: State) =>
  crierEffects(s).heist + (fishIn(s.giant?.feed) ? GT.fishHeist : 0);
// STAND-IN until the weigh-off slice publishes rivals' boasts (weighoff.crierBoasts(s)): design §8 W0 (1 + g)^(y-1) with
// noise, Big Tom +20%, Vance accurate, Hoot +5%, Mavis won't say, Vale -5%.
const BOASTERS = ["tom", "vance", "hoot", "mavis", "vale"] as const;
export function rivalBoasts(s: State, ctx: Ctx) {
  const real = ctx?.mod?.("weighoff")?.crierBoasts?.(s);
  if (real) return real;
  return BOASTERS.flatMap((id) => {
    const R = T.rivals[id],
      W = gen.rivalStandIn(s, id, s.clock.year);
    return [
      {
        id,
        name: R.name,
        est: R.boast == null ? null : Math.round(W * (1 + R.boast)),
      },
    ];
  });
}
