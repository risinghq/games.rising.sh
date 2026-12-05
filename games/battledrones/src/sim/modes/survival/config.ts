import type { RegularTheme, SurvivalDifficulty } from "../../survival-types";

/** Every tunable number of the mode (kept here so it merges cleanly). */
export const SURVIVAL = {
  /** Seconds before the first wave lands, by difficulty. */
  firstWave: { easy: 110, normal: 95, hard: 85 } as Record<
    SurvivalDifficulty,
    number
  >,
  /** Seconds from one wave spawning to the next. */
  interval: 50,
  /** …and after a boss wave. */
  bossInterval: 60,
  /** Once the field is clear, the next wave comes at most this many seconds later. */
  afterClear: 30,
  /** Seconds of public warning (banner, minimap arrow) before a wave spawns. */
  warn: 15,
  /** Wave budget in scrap: (base + growth · n^exp) × difficulty multiplier. */
  budgetBase: 240,
  budgetGrowth: 228,
  budgetExp: 1.4,
  budgetMult: { easy: 0.7, normal: 1, hard: 1.3 } as Record<
    SurvivalDifficulty,
    number
  >,
  /**
   * The regular themes. Each block of five waves plays four of them in a
   * seeded order, then a boss; with five themes one sits each block out, in
   * a seeded turn that benches every theme once per five blocks and never
   * the one its boss grows out of (no Bomber Wing without an Air Raid first).
   */
  themes: ["air", "armour", "artillery", "mixed", "swarm"] as RegularTheme[],
  /** Boss waves get this much extra budget (on top of +1 veterancy rank). */
  bossBudget: 1.1,
  /** Live wave units at once (phone frame rate); the rest wait off-map. */
  maxLive: 30,
  /** Hard cap on units planned for one wave, and on the off-map queue. */
  maxWaveUnits: 36,
  /**
   * A Bot Swarm stops growing at the live cap (30 squads, from about wave 8
   * on Normal): a wave bigger than the cap stands at its edge, waiting for
   * the units the cap holds back, until the march timeout. Only the late
   * waves of the other themes get that big; cheap squads would from wave 8.
   */
  swarmMaxUnits: 30,
  maxPending: 60,
  /** Ticks between two units of a wave entering the map. */
  spawnEvery: 2,
  /**
   * Waves march in formation: units more than `cohesion` tiles ahead of the
   * wave's rear wait for it, until the wave gets within `releaseDist` of its
   * objective, is engaged, or has marched for `marchTimeout` seconds.
   */
  cohesion: 3,
  releaseDist: 12,
  marchTimeout: 50,
  /** Scrap for clearing the field: this × wave number. */
  clearBonus: 60,
  /** Calling a wave early pays (base + perWave · n) scrap per second skipped. */
  earlyBase: 5,
  earlyPerWave: 1,
  /** Waves from which units arrive with veterancy rank 1 and 2 (bosses +1 more). */
  rankFrom: [6, 12],
  /** Idle wave units with nothing in reach get a new objective this often. */
  retaskTicks: 20,
  /** Spawn sites must be at least this fraction of the map size from the HQ. */
  siteMinDist: 0.6,
  /**
   * Wreck value of a wave unit, as a share of its cost (skirmish wrecks are
   * worth SALVAGE.share = 30%). At 30% a defender salvaged 17–116k scrap a
   * run and lasted 30–50 waves: the waves had become an economy. The clear
   * bonus already pays for a wave beaten; the defender's own losses still
   * leave normal wrecks.
   */
  waveWreckShare: 0.05,
};
