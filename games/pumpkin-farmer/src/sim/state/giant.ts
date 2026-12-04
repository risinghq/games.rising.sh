// Giant state: the plant, its measures, history and the notebook.
import type { FeedId } from './core.js';
import type { Genome } from './genetics.js';

export interface GiantSeed {
  id: string;
  short: string;
  name: string;
  source: string;
}

export interface GiantFather {
  kind: string;
  name: string;
  line?: string;
  genome?: Genome;
}

export interface GiantPre {
  days: number;
  good: number;
  kelp: number;
}

export interface GiantDays {
  set: number;
  kelp: number;
  heavy: number;
  radio: number;
}

export interface GiantMeasure {
  day: number;
  ott: number;
  est: number;
  by: string;
}

export interface GiantCreak {
  day: number;
  end: number | null;
  outcome: string | null;
  practice: boolean;
  soft: boolean;
}

export interface GiantScarsBy {
  sunscald: number;
  crack: number;
  heist: number;
  goat: number;
  scuff: number;
}

export interface GiantResult {
  W: number | null;
  place: number | null;
  exhibition: boolean;
  dq: boolean;
  pct: number | null;
  pretty?: number | null;
  fallback?: boolean;
}

export interface GiantSecret {
  vigor: number;
  potEff: number;
  rhoZ: number;
  cavityU: number;
  rho: number;
  wTrue: number;
}

export interface GiantCrier {
  pending?: boolean;
  told: boolean;
  est: number | null;
  day: number;
}

export interface GiantLastRecord {
  lb: number;
  days: number;
  name: string;
}

export interface GiantTipPending {
  day: number;
  text: string;
}

export interface GiantHistoryMeasure {
  t: number;
  est: number;
}

export interface GiantHistoryResult {
  W: number | null;
  place: number | null;
  exhibition: boolean;
}

export interface GiantHistory {
  year: number;
  name: string | null;
  measures: GiantHistoryMeasure[];
  result: GiantHistoryResult | null;
  split: string | null;
  creaks: number;
}

export interface GiantMoving {
  day: number;
  pick: number;
  fc: number | null;
  f: number | null;
  rootDays: number | null;
  rootedDay: number | null;
  foggier: boolean;
}

export interface GiantNotebookChoice {
  d: number;
  id: string;
  text: string;
}

export interface GiantNotebook {
  choices: GiantNotebookChoice[];
}

export interface GiantWave {
  from: number;
  scalds: number;
}

/** One plant: the main giant (plot 1) or the second plot. */
export interface GiantPlant {
  plot: number;
  stage: string;
  seed: GiantSeed;
  genome: Genome;
  F: number;
  het: boolean;
  color: string;
  shape: string;
  stripe: boolean;
  evenness: number;
  name: string | null;
  startDay: number | null;
  germDay: number | null;
  failed: boolean;
  transplantDay: number | null;
  vineDay: number | null;
  flowerDay: number | null;
  cardDay: number | null;
  dawn: number;
  fails: number;
  setDay: number | null;
  cullDay: number | null;
  t: number;
  father: GiantFather | null;
  hat: boolean;
  moon: number | null;
  cull: string | null;
  twins: boolean;
  vigorHint: string | null;
  pre: GiantPre;
  days: GiantDays;
  m: number;
  mHist: number[];
  swing: number;
  stressHist: number[];
  wc: number;
  gain: number;
  est: number;
  ottShown: number;
  measures: GiantMeasure[];
  bestPerDay: number;
  creaking: boolean;
  creakDays: number;
  practice: boolean;
  softSpot: boolean;
  creaks: GiantCreak[];
  split: string | null;
  splitDay: number | null;
  cracked: boolean;
  treated: boolean;
  seedsOk: boolean;
  scars: number;
  scarsBy: GiantScarsBy;
  rotated: boolean;
  stemCrack: boolean;
  mustache: boolean;
  mutationShown: boolean;
  result: GiantResult | null;
  secret: GiantSecret;
  rootedDay?: number;
  liftCrack?: boolean;
  liftCavity?: boolean;
}

/** The main giant: the plant plus the corner it grows in (care, rituals, notebook) and the optional second plot. */
export interface Giant extends GiantPlant {
  regime: string;
  regimeDay: number;
  feedWanted: FeedId | null;
  feed: FeedId;
  fedToday: FeedId;
  shade: boolean;
  motor: boolean;
  motorCall: number;
  radio: string | null;
  kelpFree: number;
  crier: GiantCrier | null;
  talks: Record<string, number>;
  talkCount: number;
  thanked: boolean;
  knocks: number;
  thirsty: boolean;
  lastRecord: GiantLastRecord | null;
  mutation: 'white' | 'stripe' | null;
  tipNext: number;
  tipPending: GiantTipPending | null;
  tipRitual: number;
  moodYear?: number;
  history: GiantHistory[];
  moving: GiantMoving | null;
  notebook: GiantNotebook;
  receipts: Record<string, number>;
  wave: GiantWave | null;
  plot2: GiantPlant | null;
}
