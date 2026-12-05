// The plants: plot lookup, fruit state, and a fresh plant and corner.
import { round3 } from "../util.js";
import * as gen from "../genetics.js";
import type { State } from "../types.js";
import type { Giant, GiantPlant } from "../state.js";
import type { GeneticsSeed } from "../state.js";
import { D, GT, type Fruiting } from "./ctx.js";

// ------------------------------------------------------------ plants
export const plants = (s: State) =>
  s.giant?.plot2 ? [s.giant, s.giant.plot2] : s.giant ? [s.giant] : [];
export const plantOf = (s: State, plot: unknown): GiantPlant | null =>
  plot === 2 ? s.giant.plot2 : s.giant;
export const hasFruit = (p: GiantPlant | null | undefined): p is Fruiting =>
  p?.setDay != null;
export const alive = (p: GiantPlant | null | undefined): p is Fruiting =>
  hasFruit(p) && p.split !== "blowout";
export const mainAlive = (s: State) => (alive(s.giant) ? s.giant : null);

function plantFrom(seed: GeneticsSeed, plot: number): GiantPlant {
  const ph = gen.phenotype(seed.genome);
  return {
    plot,
    stage: "tin",
    seed: {
      id: seed.id,
      short: seed.short,
      name: seed.name,
      source: seed.source,
    },
    genome: seed.genome,
    F: seed.genome.F,
    het: !!seed.genome.het,
    color: ph.colour,
    shape: ph.shape,
    stripe: ph.stripe,
    evenness: round3(ph.evenness),
    name: null,
    startDay: null,
    germDay: null,
    failed: false,
    transplantDay: null,
    vineDay: null,
    flowerDay: null,
    cardDay: null,
    dawn: 0,
    fails: 0,
    setDay: null,
    cullDay: null,
    t: 0,
    father: null,
    hat: false,
    moon: null,
    cull: null,
    twins: false,
    vigorHint: null,
    pre: { days: 0, good: 0, kelp: 0 },
    days: { set: 0, kelp: 0, heavy: 0, radio: 0 },
    m: GT.regime.normal,
    mHist: [],
    swing: 0,
    stressHist: [],
    wc: 0,
    gain: 0,
    est: 0,
    ottShown: 0,
    measures: [],
    bestPerDay: 0,
    creaking: false,
    creakDays: 0,
    practice: false,
    softSpot: false,
    creaks: [],
    split: null,
    splitDay: null,
    cracked: false,
    treated: false,
    seedsOk: true,
    scars: 0,
    scarsBy: { sunscald: 0, crack: 0, heist: 0, goat: 0, scuff: 0 },
    rotated: false,
    stemCrack: false,
    mustache: false,
    mutationShown: false,
    result: null,
    secret: { vigor: 1, potEff: 0, rhoZ: 0, cavityU: 1, rho: 1, wTrue: 0 },
  };
}
// The corner's own fields. `hat` is the plant's field too: the corner's value (last year's) wins in the spread.
export type Corner = Omit<Giant, Exclude<keyof GiantPlant, "hat"> | "plot2">;
function corner(old: Giant | null, year = 1): Corner {
  const wanted = old?.feedWanted || old?.feed;
  return {
    regime: old?.regime || "normal",
    regimeDay: -99,
    feedWanted: null,
    feed:
      wanted && (year >= 2 || !["fish", "both"].includes(wanted))
        ? wanted
        : "none",
    fedToday: "none",
    shade: false,
    motor: old?.motor ?? true,
    motorCall: 0,
    radio: old?.radio ?? null,
    hat: old?.hat ?? false,
    kelpFree: 0,
    crier: null,
    talks: {},
    talkCount: 0,
    thanked: false,
    knocks: old?.knocks || 0,
    thirsty: false,
    lastRecord: null,
    mutation: null,
    tipNext: D(year === 1 ? GT.tips.firstY1 : GT.tips.first),
    tipPending: null,
    tipRitual: 0,
    history: old?.history || [],
    // [C] Moving Day ({ day, pick, fc, f, rootDays, rootedDay } once the card is answered), the Notebook's choices this year
    // ([{ d, id, text }]: what you chose and, later, what came of it), the receipts filed (heat, cull) and the heat wave now
    moving: null,
    notebook: { choices: [] },
    receipts: {},
    wave: null,
  };
}
export function setup(s: State, old: Giant | null) {
  const [a, b] = gen.seedsForSpring(s);
  s.giant = {
    ...plantFrom(a, 1),
    ...corner(old, s.clock.year),
    plot2: b ? plantFrom(b, 2) : null,
  };
}
