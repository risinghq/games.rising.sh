import type { Faction, Unit, World } from "../../types";
import type { SurvivalState } from "../../survival-types";

export const attacker = (s: SurvivalState): Faction =>
  s.defender === "blue" ? "red" : "blue";

export const isWaveUnit = (s: SurvivalState, u: Unit) =>
  u.faction !== s.defender;

/** Live wave units plus those still queued off-map. */
export function waveUnitsLeft(w: World): number {
  const s = w.survival;
  if (!s) return 0;
  let n = s.pending.length;
  for (const u of w.units.values()) if (isWaveUnit(s, u)) n++;
  return n;
}
