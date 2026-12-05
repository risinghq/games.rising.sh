// What the Goliath AI remembers between passes: sites, plans and the memo.
import { type BuildingKind } from "../../types";
import type { AiState } from "../commander";
import { type Cluster } from "./fields";

export type P = { x: number; y: number };
export type Phase =
  | "muster"
  | "march"
  | "lift"
  | "dig"
  | "hold"
  | "pack"
  | "siege"
  | "retreat"
  | "guard";

export interface Site {
  kind: "field" | "relay" | "front";
  /** Where it digs in: a tile centre with open ground all round it. */
  at: P;
  /** The field it works (its centre), for a field site. */
  field: P | null;
  value: number;
  score: number;
  /** Over water (or the long way round by ground): two Condors fly it. */
  lift: boolean;
  relayId?: number;
}

export interface Plan {
  phase: Phase;
  since: number;
  site: Site | null;
  /** Where it goes after packing up. */
  next: Phase;
  escorts: number[];
  harvesters: number[];
  /** Outposts started at the site it holds now (each kind once a stay). */
  outposts: BuildingKind[];
  /** Condors held for its lift, their HP at take-off, a flank waypoint. */
  carriers: number[];
  launchHp: number[];
  waypoint: P | null;
  lifting: boolean;
  liftTick: number;
  /** Where the lift took off (a called-off lift flies back there), and where a called-off one comes down. */
  origin: P | null;
  landing: P | null;
  /** No lift is tried again before this tick (one just failed for want of Condors or a clear sky). */
  noLift: number;
  tries: number;
  /** Tick of the last move order, and of the last re-check of a held site. */
  moved: number;
  checked: number;
}

export interface Memo {
  plans: Map<number, Plan>;
  /** Scrap set aside for the next Goliath. */
  fund: number;
  /** Our income tally (harvest, salvage, objectives) at the last pass, and a minute of samples. */
  tally: number | null;
  income: { tick: number; total: number }[];
  /** The HQ's centre while it stood: home, and the frame for everything after it falls. */
  home: P | null;
  /** An outpost under construction, and for whom. */
  outpost: { kind: BuildingKind; goliathId: number } | null;
  lastOutpost: number;
  lastOrder: number;
  gantryFail: number;
  /** A Gantry of ours stood at the last look, and how many have been lost. */
  gantryUp: boolean;
  gantriesLost: number;
  /** Tick a building last found no room (no HQ: the rings are full). */
  noRoom: number;
  /** Strikes on enemy Goliaths: when, and who went. */
  hunts: Map<number, { tick: number; ids: number[] }>;
  /** Field clusters, re-read every few seconds. */
  clusters: { tick: number; list: Cluster[] } | null;
  /** Sites given up on, until a tick. */
  avoid: (P & { until: number })[];
}

export const memos = new WeakMap<AiState, Memo>();
export function memo(s: AiState): Memo {
  let m = memos.get(s);
  if (!m) {
    m = {
      plans: new Map(),
      fund: 0,
      tally: null,
      income: [],
      home: null,
      outpost: null,
      lastOutpost: -1e9,
      lastOrder: -1e9,
      gantryFail: -1e9,
      gantryUp: false,
      gantriesLost: 0,
      noRoom: -1e9,
      hunts: new Map(),
      clusters: null,
      avoid: [],
    };
    memos.set(s, m);
  }
  return m;
}
