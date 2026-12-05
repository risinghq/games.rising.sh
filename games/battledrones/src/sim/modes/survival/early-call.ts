import { TICK_RATE } from "../../balance";
import type { Faction, World } from "../../types";
import { SURVIVAL } from "./config";
import { waveUnitsLeft } from "./side";

/**
 * Scrap the defender would get for calling the next wave right now (0 =
 * can't): only with the field clear, and not before wave 1 (the opening
 * build-up is no time for a misclick).
 */
export function earlyCallBonus(w: World): number {
  const s = w.survival;
  if (!s || w.winner || s.warned || s.wave < 1 || waveUnitsLeft(w) > 0)
    return 0;
  const skipped = s.nextWaveTick - SURVIVAL.warn * TICK_RATE - w.tick;
  if (skipped < 3 * TICK_RATE) return 0;
  return Math.round(
    (skipped / TICK_RATE) *
      (SURVIVAL.earlyBase + SURVIVAL.earlyPerWave * (s.wave + 1)),
  );
}

/** The defender calls the next wave now (its warning starts this tick) for a bonus. */
export function callWaveEarly(w: World, faction: Faction): void {
  const s = w.survival;
  if (!s || faction !== s.defender) return;
  const bonus = earlyCallBonus(w);
  if (bonus <= 0) return;
  w.factions[faction].scrap += bonus;
  s.bonusEarned += bonus;
  s.earlyBonus = bonus;
  s.nextWaveTick = w.tick + SURVIVAL.warn * TICK_RATE;
}
