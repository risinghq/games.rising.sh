// Patch state: rows, fruit, the barn, fads, shinies, the report and the lessons.


export interface PatchRowStock {
  green: number;
  prime: number;
  soft: number;
  rotten: number;
}

export interface PatchRowShiny {
  id: string;
  kind: string;
}

export interface PatchRowPlan {
  variety: string;
  day: number;
  waited?: boolean;
}

export interface PatchRowBy {
  green: number;
  prime: number;
  soft: number;
}

/** Fruit goes green, then prime, then soft; it leaves the row when it rots. */
export type FruitStage = 'green' | 'prime' | 'soft';

export interface PatchRowFruit {
  v: string;
  n: number;
  off: number | null;
  st: FruitStage;
  age: number;
  sa: number;
  tr: boolean;
  rd?: number;
  o?: number;
}

export interface PatchRowRot {
  n: number;
  d: number;
  v: string;
}

export interface PatchRowLost {
  dry: number;
  fog: number;
}

export interface PatchRow {
  open: boolean;
  variety: string | null;
  plantedDay: number | null;
  progress: number;
  stage: string;
  stock: PatchRowStock;
  health: number;
  bugs: number;
  mildew: number;
  shiny: PatchRowShiny | null;
  late: boolean;
  plan: PatchRowPlan | null;
  set: number;
  beeFrac: number;
  by: Record<string, PatchRowBy>;
  fruit: PatchRowFruit[];
  rot: PatchRowRot[];
  beeDays: number;
  beeGood: number;
  sprayed: boolean;
  sprayUntil: number;
  milkUntil: number;
  drop: number;
  ripeDay: number | null;
  midDay: number | null;
  lost: PatchRowLost;
  told: number;
  slow: number;
  shieldUntil: number;
  setDay?: number;
}

export interface PatchBarnLot {
  v: string;
  n: number;
  age: number;
  st: FruitStage;
  sa: number;
  tr: boolean;
  o?: number;
}

export interface PatchFad {
  year: number;
  variety: string;
  confidence: number;
  held: boolean;
  viral: string | null;
  revealed: boolean;
}

export interface PatchShiny {
  id: string;
  row: number | null;
  v: string;
  kind: string;
  state: string;
  day: number;
  until: number;
  year: number;
  value?: number;
}

export interface PatchVolunteer {
  spot: string;
  day: number;
  shiny: boolean;
  state: string;
  seen?: boolean;
}

export interface PatchSwarm {
  spot: string;
  day: number;
}

export interface PatchReportRowLost {
  bugs: number;
  dry: number;
  mildew: number;
  goat: number;
}

export interface PatchReportRow {
  variety: string;
  plantedDay: number | null;
  ripeDay: number | null;
  set: number;
  beeFrac: number;
  sold: number;
  soldSoft: number;
  soft: number;
  softDaySum: number;
  rotten: number;
  green: number;
  cut: number;
  restocked: number;
  truckedSold: number;
  clusters: number;
  mildew: number;
  soldOutDay: number | null;
  lost: PatchReportRowLost;
  wk?: number[];
}

export interface PatchReportBarn {
  cut: number;
  out: number;
  soft: number;
  rotten: number;
}

export interface PatchReportTrucked {
  lots: number;
  n: number;
}

export interface PatchReportOct {
  big: number;
  small: number;
  missBig: number;
  missSmall: number;
  soft: number;
}

export interface PatchReport {
  y: number;
  rows: (PatchReportRow | null)[];
  unmet: Record<string, number>;
  barn: PatchReportBarn;
  trucked: PatchReportTrucked;
  oct: PatchReportOct[];
  wkd: PatchReportOct;
}


export interface PatchShelfLast {
  lvl: number[];
  stage: string[];
  hi: number[];
  feed: number[][];
  at: number[][][];
  slip: number[];
  tally: number;
  tLvl: number[];
  tAt: number[][];
  tWater: number;
  tSlip: boolean;
}

export interface PatchB {
  handover: boolean;
  planned: boolean;
  honey: boolean;
  honeyLast: number | null;
  safety: boolean;
  window: boolean;
  lapse: boolean;
  fogJobs: number;
  sowAt: number | null;
}

export interface Patch {
  rows: PatchRow[];
  moisture: number;
  wet: boolean;
  watered: number;
  firstPlant: number | null;
  barn: Record<string, number>;
  barnLots: PatchBarnLot[];
  hives: number;
  freeHives: number;
  honeyJars: number;
  honeyReady: number;
  honeyTotal: number;
  fad: PatchFad | null;
  nextFad: PatchFad | null;
  shinies: PatchShiny[];
  volunteer: PatchVolunteer | null;
  swarm: PatchSwarm | null;
  trucked: { day: number; n: number }[];
  barnGoal: string | null;
  seq: number;
  hist: Record<string, number[][]>;
  report: PatchReport;
  lastReport: PatchReport | null;
  shelfLast: PatchShelfLast | null;
  sown: Record<string, number>;
  b: PatchB;
  barnDay?: number | null;
}
