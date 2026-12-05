import type { BuildingKind, Faction, UnitKind } from "../../sim/types";

export interface OwnUnit {
  id: number;
  kind: UnitKind;
  x: number;
  y: number;
  hp: number;
  order: string;
  rank: number;
  extra: string[];
}

export interface OwnBuilding {
  id: number;
  kind: BuildingKind;
  x: number;
  y: number;
  hp: number;
  queue: { kind: UnitKind; secs: number }[];
  rally: [number, number] | null;
  stunned: boolean;
}

export interface SeenEnemy {
  id: number;
  kind: UnitKind;
  x: number;
  y: number;
  hp: number;
  rank: number;
  airborne?: boolean;
}

export interface KnownEnemyBuilding {
  id: number;
  kind: BuildingKind;
  x: number;
  y: number;
  /** Health, only while its footprint is in sight right now. */
  hp: number | null;
}

export interface Observation {
  side: Faction;
  tick: number;
  scrap: number;
  meter: number;
  pending: {
    kind: BuildingKind;
    pct: number;
    secs: number;
    ready: boolean;
  } | null;
  buildings: OwnBuilding[];
  units: OwnUnit[];
  enemies: SeenEnemy[];
  enemyBuildings: KnownEnemyBuilding[];
  uplinks: {
    id: number;
    x: number;
    y: number;
    owner: "ours" | "theirs" | null;
    bar: number;
    contested: boolean;
    taking: "us" | "enemy" | null;
    infantryOnly: boolean;
    crewed: boolean;
  }[];
  crates: {
    id: number;
    x: number;
    y: number;
    reward: string;
    landsIn: number;
    expiresIn: number;
  }[];
  strikes: {
    id: number;
    ours: boolean;
    power: string;
    x: number;
    y: number;
    radius: number;
    landsIn: number;
  }[];
  powers: { name: string; cost: number; status: string }[];
  wrecks: { x: number; y: number; value: number; hot: boolean }[];
  winner: Faction | "draw" | null;
}

/** What the arena adds around the state: the round, the news, last orders' results, the notes. */
export interface ObserveExtras {
  round: number;
  lastRound: number;
  roundSecs: number;
  /** Where the building under construction will go (own frame), if decided. */
  placeAt?: [number, number] | null;
  news?: string[];
  results?: string[];
  notes?: string;
  /** Rounds still being skipped by `wait`. */
  waiting?: number;
}

export interface BriefingOptions {
  roundTicks: number;
  maxTicks: number;
}
