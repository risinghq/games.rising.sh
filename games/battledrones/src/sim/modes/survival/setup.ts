import { TICK_RATE } from "../../balance";
import type { Faction, World } from "../../types";
import { hqOf, removeBuilding } from "../../world";
import { SURVIVAL } from "./config";
import { computeSites } from "./sites";
import type { SurvivalOptions } from "../../survival-types";

/**
 * Turn a freshly created skirmish world into a Last Stand: remove the
 * attacking side's HQ and harvester, find the spawn sites, schedule wave 1.
 */
export function setupSurvival(
  w: World,
  opts: SurvivalOptions = {},
  defender: Faction = "blue",
): void {
  const foe: Faction = defender === "blue" ? "red" : "blue";
  for (const b of [...w.buildings.values()])
    if (b.faction === foe) removeBuilding(w, b);
  for (const u of [...w.units.values()])
    if (u.faction === foe) w.units.delete(u.id);
  w.factions[foe].scrap = 0;
  const difficulty = opts.difficulty ?? "normal";
  const hq = hqOf(w, defender);
  w.survival = {
    difficulty,
    defender,
    wave: 0,
    theme: null,
    site: -1,
    cleared: 0,
    nextWaveTick:
      (opts.firstWave ?? SURVIVAL.firstWave[difficulty]) * TICK_RATE,
    warned: false,
    earlyBonus: 0,
    sites: hq ? computeSites(w, hq) : [],
    pending: [],
    spawned: 0,
    lastSpawnTick: -1000,
    bonusEarned: 0,
    marches: [],
    members: new Map(),
    ...(opts.interval ? { interval: opts.interval } : {}),
    wreckShare: SURVIVAL.waveWreckShare,
  };
}
