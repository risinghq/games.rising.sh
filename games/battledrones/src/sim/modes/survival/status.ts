import { TICK_RATE } from "../../balance";
import { unitSeenBy } from "../../infantry";
import type { Faction, Unit, World } from "../../types";
import { buildingCenter, dist, distToBuilding, hqOf } from "../../world";
import { earlyCallBonus } from "./early-call";
import { isWaveUnit, waveUnitsLeft } from "./side";
import { waveSite } from "./sites";
import { waveName, waveTheme } from "./themes";
import type { SpawnSite, WaveTheme } from "../../survival-types";

/** Waves survived so far: every spawned wave, minus the current one unless its field was cleared. */
export function wavesSurvived(w: World): number {
  const s = w.survival;
  if (!s) return 0;
  return s.cleared >= s.wave ? s.wave : s.wave - 1;
}

export interface SurvivalStatus {
  wave: number;
  /** Units of the current wave still alive or queued. */
  left: number;
  next: number;
  nextTheme: WaveTheme;
  nextName: string;
  /** Seconds until the next wave spawns. */
  nextIn: number;
  warned: boolean;
  /** Where the next wave enters (once warned) or the current one entered. */
  site: SpawnSite | null;
  callBonus: number;
  survived: number;
}

export function survivalStatus(w: World): SurvivalStatus | null {
  const s = w.survival;
  if (!s) return null;
  const next = s.wave + 1;
  const left = waveUnitsLeft(w);
  const site = s.warned
    ? (s.sites[waveSite(w, next)] ?? null)
    : left > 0
      ? (s.sites[s.site] ?? null)
      : null;
  return {
    wave: s.wave,
    left,
    next,
    nextTheme: waveTheme(w, next),
    nextName: waveName(w, next),
    nextIn: Math.max(0, (s.nextWaveTick - w.tick) / TICK_RATE),
    warned: s.warned,
    site,
    callBonus: earlyCallBonus(w),
    survived: wavesSurvived(w),
  };
}

/**
 * For a defending AI: a point to hold. Attackers it can see near the base
 * come first (the base is under siege); otherwise a line a few tiles out
 * toward where the next (or current) wave enters — that much is public.
 */
export function survivalHoldPoint(
  w: World,
  faction: Faction,
): { x: number; y: number; engage: boolean } | null {
  const s = w.survival;
  if (!s || faction !== s.defender) return null;
  const hq = hqOf(w, faction);
  if (!hq) return null;
  const c = buildingCenter(hq);
  let near: Unit | null = null;
  let bestD = Infinity;
  for (const u of w.units.values()) {
    if (!isWaveUnit(s, u) || !unitSeenBy(w, faction, u)) continue; // (a Sniper hidden in the woods is no engage point)
    let d = dist(u.x, u.y, c.x, c.y);
    for (const b of w.buildings.values())
      if (b.faction === faction) d = Math.min(d, distToBuilding(b, u.x, u.y));
    if (d < bestD) {
      bestD = d;
      near = u;
    }
  }
  if (near && bestD < 14) return { x: near.x, y: near.y, engage: true };
  const site =
    s.sites[
      s.warned || waveUnitsLeft(w) === 0 ? waveSite(w, s.wave + 1) : s.site
    ];
  if (!site) return { x: c.x, y: c.y, engage: false };
  const d = Math.max(1, dist(c.x, c.y, site.x, site.y));
  const k = Math.min(7, d) / d;
  return {
    x: c.x + (site.x - c.x) * k,
    y: c.y + (site.y - c.y) * k,
    engage: false,
  };
}
