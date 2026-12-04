/**
 * Last Stand: a survival mode. The red side has no base or economy; a wave
 * director spawns themed, announced red waves from the map edges and sends
 * them at the defender's base. The run ends when the defender's HQ falls;
 * the score is the number of waves survived.
 *
 * Pure and deterministic: every choice derives from the match seed through
 * rand.ts, and step() only calls into this module when World.survival is set.
 */

export { SURVIVAL } from "./config";
export { callWaveEarly, earlyCallBonus } from "./early-call";
export { tickSurvival } from "./director";
export { planWave, waveBudget, waveRank, type WavePlan } from "./plan";
export { setupSurvival } from "./setup";
export { groundReach, waveSite } from "./sites";
export { waveUnitsLeft } from "./side";
export { survivalHoldPoint, survivalStatus, wavesSurvived, type SurvivalStatus } from "./status";
export { THEME_COUNTERS, THEME_NAMES, waveName, waveTheme } from "./themes";
export type {
  March,
  PendingSpawn,
  RegularTheme,
  SpawnSite,
  SurvivalDifficulty,
  SurvivalOptions,
  SurvivalState,
  WaveTheme
} from "./types";
