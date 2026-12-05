// Weigh-off state: steps, entries, rivals, standings and records.
import type { RivalId } from "../tuning.js";

export type Grade = "perfect" | "good" | "wobble";
export type Brow = "up" | "slight" | "none";
export type LiftAuto = "ring" | "forklift" | null;

/** One pair of eyes in the Night Watch: when it shows, where, and who covers it without the player. */
export interface WatchPair {
  k: number;
  at: number;
  vis: number;
  x: number;
  y: number;
  z: number;
  where: string;
  auto: "biscuit" | "flood" | "mavis" | null;
}
export interface WatchResult {
  caught: boolean[];
  misses: number;
  scratches: number;
  mustache: boolean;
}
export interface LiftResult {
  grades: Grade[];
  scuff: boolean;
  crack: boolean;
  perfect: boolean;
}
export interface Standing {
  id: string;
  place: number;
  W: number;
}
export interface Prize {
  cat: string;
  label: string;
  amount: number;
  id?: string;
  shiny?: string;
}

/** One step of the weigh-off day, tagged by `k`. The fields besides `k` are filled when the step is entered. */
export type WeighoffStep =
  | { k: "eve" | "dawn" | "arrive" | "welcome" }
  | {
      k: "watch";
      pairs: WatchPair[];
      seconds: number;
      flood: boolean;
      mavis: boolean;
      nap: boolean;
      done?: boolean;
      result?: WatchResult;
    }
  | {
      k: "lift";
      plot: number;
      id: string;
      auto: LiftAuto;
      beats: number;
      mavisAt: number;
      ring: number;
      neighbours: number;
      done?: boolean;
      result?: LiftResult;
    }
  | {
      k: "inspect";
      plot: number;
      id: string;
      pass: boolean;
      brow: Brow;
      lines: string[];
    }
  | { k: "pretty"; judges: string[] }
  | {
      k: "weigh";
      id: string;
      read?: string;
      note?: string;
      standings: Standing[];
      dq: boolean;
      pb?: boolean;
      record?: boolean;
      verdict?: string;
    }
  | {
      k: "results";
      place: number | null;
      prizes: Prize[];
      total: number;
      pb: boolean;
      record: boolean;
      crown: boolean;
      best: string | null;
      W: number | null;
      pct: number | null;
      prettyPlace: number | null;
      winner: string | null;
      vows: RivalId | null;
      exhibition: boolean;
      seeds?: string;
    };
export type WeighoffStepOf<K extends WeighoffStep["k"]> = Extract<
  WeighoffStep,
  { k: K }
>;

export interface WeighoffEntry {
  id: string;
  you: boolean;
  plot?: number;
  name: string;
  grower: string;
  farm: string;
  species: string;
  est: number | null;
  sortEst: number;
  dq: boolean;
  weighed: boolean;
  pallet: number;
  gag?: boolean;
  beauty?: number;
  exhibition?: boolean;
  W?: number;
  chart?: number;
  pct?: number;
  place?: number | null;
}

export interface WeighoffRival {
  id: RivalId;
  W: number;
  chart: number;
  est: number | null;
  dq: boolean;
  show: boolean;
  gag: boolean;
  vows: boolean;
  pretty: number;
  name: string;
}

export type WeighoffRivals = Record<RivalId, WeighoffRival>;

export interface WeighoffRolls {
  heist: number;
  swarm: number;
}

export interface WeighoffPrettyBoard {
  id: string;
  cards: number[] | null;
  total: number;
  mustache?: boolean;
  place?: number;
}

export interface WeighoffPretty {
  judges: string[];
  board: WeighoffPrettyBoard[];
  ranked: string[];
  place: number | null;
  asleep: boolean;
}

export interface WeighoffLine {
  W: number;
  year: number;
}

export interface WeighoffHistoryWinner {
  id: string;
  W: number;
}

export interface WeighoffHistory {
  year: number;
  place: number | null;
  W: number | null;
  pct: number | null;
  name: string | null;
  exhibition: boolean;
  pretty: number | null;
  total: number;
  winner: WeighoffHistoryWinner | null;
  crown: boolean;
  record: boolean;
}

export interface WeighoffBest {
  W: number;
  year: number;
  name: string;
}

export interface WeighoffRecord {
  W: number;
  who: string;
  year: number;
  you?: boolean;
  name?: string;
}

export interface Weighoff {
  year: number;
  stage: string | null;
  i: number;
  steps: WeighoffStep[];
  entries: WeighoffEntry[];
  order: string[];
  rivals: WeighoffRivals;
  rolls: WeighoffRolls;
  heist: boolean;
  pretty: WeighoffPretty | null;
  results: null;
  lines: Partial<Record<RivalId, WeighoffLine>>;
  history: WeighoffHistory[];
  best: WeighoffBest | null;
  record: WeighoffRecord;
  vows: RivalId | null;
  forklift: number;
}
