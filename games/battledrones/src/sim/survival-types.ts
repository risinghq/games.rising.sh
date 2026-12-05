import type { Faction, UnitKind } from "./types";

export type WaveTheme =
  | "air"
  | "armour"
  | "artillery"
  | "mixed"
  | "swarm"
  | "boss";
/** The themes that rotate through the four regular slots of each block of five waves. */
export type RegularTheme = Exclude<WaveTheme, "boss">;
export type SurvivalDifficulty = "easy" | "normal" | "hard";

export interface SurvivalOptions {
  difficulty?: SurvivalDifficulty;
  /** Ops: seconds before the first wave, and between waves (bosses get +10 s). Default: SURVIVAL. */
  firstWave?: number;
  interval?: number;
}

export interface SpawnSite {
  /** Ground entry tile centre (reachable from the defender's HQ). */
  x: number;
  y: number;
  /** Air entry point on the map edge. */
  ax: number;
  ay: number;
  /** Compass direction on the map, e.g. "north-east". */
  dir: string;
}

export interface PendingSpawn {
  kind: UnitKind;
  rank: number;
  wave: number;
  site: number;
}

/** A wave marching in formation toward the base. */
export interface March {
  wave: number;
  theme: WaveTheme;
  /** Objective (entity id and where it was). */
  id: number;
  x: number;
  y: number;
  /** Spawn site the wave enters from. */
  site: number;
  started: number;
}

export interface SurvivalState {
  difficulty: SurvivalDifficulty;
  /** The defending faction (the player); waves belong to the other side. */
  defender: Faction;
  /** Number of the latest wave spawned (0 before the first). */
  wave: number;
  /** Theme and spawn site of the latest wave. */
  theme: WaveTheme | null;
  site: number;
  /** Latest wave number at which the field was completely clear. */
  cleared: number;
  /** Tick at which the next wave spawns. */
  nextWaveTick: number;
  /** Has the next wave's warning gone out? */
  warned: boolean;
  /** Scrap paid for calling the next wave early (shown with its warning). */
  earlyBonus: number;
  sites: SpawnSite[];
  /** Wave units waiting off-map for a free slot under the live cap. */
  pending: PendingSpawn[];
  /** Units spawned so far (formation slot counter). */
  spawned: number;
  lastSpawnTick: number;
  /** Scrap earned from clear and early-call bonuses. */
  bonusEarned: number;
  /** Waves still marching in formation. */
  marches: March[];
  /** Wave unit id → its wave number. */
  members: Map<number, number>;
  /** Seconds between waves when an op sets its own pace (else SURVIVAL.interval). */
  interval?: number;
  /** Wreck value of a wave unit as a share of its cost (salvage.ts; SURVIVAL.waveWreckShare). */
  wreckShare: number;
}
