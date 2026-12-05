import { TICK_RATE } from "../../balance";
import type { World } from "../../types";
import { hqOf } from "../../world";
import { SURVIVAL } from "./config";
import { tickMarches } from "./march";
import { objective } from "./objectives";
import { planWave } from "./plan";
import { retask } from "./retask";
import { attacker, isWaveUnit, waveUnitsLeft } from "./side";
import { waveSite } from "./sites";
import { spawnWaveUnit } from "./spawn";
import { waveName, waveTheme } from "./themes";

/** Advance the wave director one tick (called from step after deaths). */
export function tickSurvival(w: World): void {
  const s = w.survival;
  if (!s || w.winner) return;
  // Last Stand is a base to hold: the run ends when the HQ falls, Goliath or not
  if (!hqOf(w, s.defender)) {
    w.winner = attacker(s);
    return;
  }
  const warnTicks = SURVIVAL.warn * TICK_RATE;

  // the field is clear: pay the bonus and bring the next wave forward
  if (s.wave > s.cleared && waveUnitsLeft(w) === 0) {
    s.cleared = s.wave;
    const bonus = SURVIVAL.clearBonus * s.wave;
    w.factions[s.defender].scrap += bonus;
    s.bonusEarned += bonus;
    if (!s.warned)
      s.nextWaveTick = Math.min(
        s.nextWaveTick,
        w.tick + SURVIVAL.afterClear * TICK_RATE,
      );
    w.fx.push({
      type: "waveCleared",
      wave: s.wave,
      bonus,
      next: waveName(w, s.wave + 1),
      nextTheme: waveTheme(w, s.wave + 1),
    });
  }

  // public warning ahead of the next wave
  if (!s.warned && w.tick >= s.nextWaveTick - warnTicks) {
    s.warned = true;
    const n = s.wave + 1;
    const site = s.sites[waveSite(w, n)];
    if (site)
      w.fx.push({
        type: "waveIncoming",
        wave: n,
        theme: waveTheme(w, n),
        name: waveName(w, n),
        x: site.x,
        y: site.y,
        dir: site.dir,
        eta: Math.max(0, s.nextWaveTick - w.tick),
        early: s.earlyBonus,
      });
    s.earlyBonus = 0;
  }

  // the wave arrives
  if (w.tick >= s.nextWaveTick) {
    const plan = planWave(w, s.wave + 1, s.difficulty);
    s.wave = plan.wave;
    s.theme = plan.theme;
    s.site = plan.site;
    s.warned = false;
    const every = s.interval ?? SURVIVAL.interval;
    s.nextWaveTick =
      w.tick +
      (plan.theme === "boss"
        ? every + SURVIVAL.bossInterval - SURVIVAL.interval
        : every) *
        TICK_RATE;
    for (const kind of plan.units)
      if (s.pending.length < SURVIVAL.maxPending)
        s.pending.push({
          kind,
          rank: plan.rank,
          wave: plan.wave,
          site: plan.site,
        });
    const site = s.sites[plan.site];
    if (site) {
      const obj = objective(w, s, plan.theme, site.x, site.y);
      if (obj)
        s.marches.push({
          wave: plan.wave,
          theme: plan.theme,
          id: obj.id,
          x: obj.x,
          y: obj.y,
          site: plan.site,
          started: w.tick,
        });
      w.fx.push({
        type: "waveSpawned",
        wave: plan.wave,
        theme: plan.theme,
        name: plan.name,
        x: site.x,
        y: site.y,
        count: plan.units.length,
      });
    }
  }

  // units stream in from the edge, a few per second, under the live cap
  if (s.pending.length > 0 && w.tick - s.lastSpawnTick >= SURVIVAL.spawnEvery) {
    let live = 0;
    for (const u of w.units.values()) if (isWaveUnit(s, u)) live++;
    if (live < SURVIVAL.maxLive) {
      const p = s.pending.shift()!;
      spawnWaveUnit(w, s, p);
      s.lastSpawnTick = w.tick;
    }
  }

  if (w.tick % TICK_RATE === 0) tickMarches(w, s);
  if (w.tick % SURVIVAL.retaskTicks === 0) retask(w, s);
}
