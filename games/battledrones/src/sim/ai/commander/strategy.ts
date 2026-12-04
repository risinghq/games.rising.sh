import type { BuildingKind, Faction } from "../../types";

export type AiMode = "buildup" | "harass" | "assault";
export type Difficulty = "easy" | "normal" | "hard";

/** A commander personality: opening, economy size, army mix, aggression. */
export interface Strategy {
  name: StrategyName;
  /** One-line description for the spectator HUD. */
  label: string;
  /** Buildings wanted, in order (duplicates = build that many). */
  buildOrder: BuildingKind[];
  harvesters: number;
  /** Army value (scrap cost) that triggers the all-in assault. */
  assaultValue: number;
  /** Idle raiders required before a harass raid launches. */
  harassGroup: number;
  /** Air force first: the Fab Plant only makes anti-air and a small home guard. */
  airOnly?: boolean;
  /** Lean on heavy tech ground units (mastodons, lancers, mortars). */
  heavy?: boolean;
  /** Early raids use stingers as well as wasps. */
  groundRaids?: boolean;
  /**
   * Share of the army's value it keeps in robot infantry once it has an
   * Assembly Bay (Troopers, with Rocket Squads against armour and air).
   * Without it, the Bay only answers what it sees: Rockets for Mastodons,
   * Snipers for enemy infantry.
   */
  infantry?: number;
  /** Rocket Squads it keeps per Mastodon of its own, as escorts (Ironclad). */
  escorts?: number;
  /** No Assembly Bay in its plans, but it builds one for Rocket Squads once it has seen heavy armour (Mastodons, Hornets). */
  bayVsArmour?: boolean;
}

export type StrategyName = "balanced" | "rush" | "airswarm" | "boom" | "skyforce" | "ironclad";

export const STRATEGIES: Record<StrategyName, Strategy> = {
  /** Steady macro: factory, airpad, tech, then an Assembly Bay; standard timing, the odd Condor drop. */
  balanced: {
    name: "balanced",
    label: "Balanced",
    buildOrder: ["fab-plant", "airpad", "turret", "tech-lab", "assembly-bay", "depot", "turret", "radar"],
    harvesters: 4,
    assaultValue: 1700,
    harassGroup: 2,
    infantry: 0.25
  },
  /**
   * Early ground pressure: Troopers from an early Assembly Bay alongside
   * Stinger raids in packs of five, two factories, the earliest and smallest
   * waves, Condor drops on the harvesters. A fifth harvester pays for it:
   * every side's starting Trooper Squad blunts the opening raids (at 4 it
   * won 18–26% of tools/pacing.ts games with infantry in; 40% at 5).
   */
  rush: {
    name: "rush",
    label: "Rush",
    buildOrder: ["fab-plant", "assembly-bay", "turret", "airpad", "fab-plant", "tech-lab"],
    harvesters: 5,
    assaultValue: 1400,
    harassGroup: 5,
    groundRaids: true,
    infantry: 0.4
  },
  /** Airpad first: relentless wasp raids, bombers later; Rocket Squads when Mastodons show up. */
  airswarm: {
    name: "airswarm",
    label: "Air Swarm",
    buildOrder: ["airpad", "fab-plant", "turret", "tech-lab", "depot", "airpad"],
    harvesters: 4,
    assaultValue: 1700,
    harassGroup: 2,
    bayVsArmour: true
  },
  /**
   * Greedy economy: extra harvesters, a forward depot, a huge late push;
   * Rocket Squads from an Assembly Bay once Mastodons show up.
   * (The depot comes after a turret and the Tech Lab: with every side's
   * starting Trooper Squad on guard, a depot second won it 74–76% of
   * tools/pacing.ts games; 61% this way.)
   */
  boom: {
    name: "boom",
    label: "Boom",
    buildOrder: ["fab-plant", "turret", "tech-lab", "depot", "airpad", "turret", "radar", "sam-site"],
    harvesters: 4,
    assaultValue: 2000,
    harassGroup: 3,
    bayVsArmour: true
  },
  /**
   * Air force: wasps, raptors and hornets; the late Fab Plant only guards
   * home, and Rocket Squads from an Assembly Bay join it once Mastodons show up.
   */
  skyforce: {
    name: "skyforce",
    label: "Skyforce",
    buildOrder: ["airpad", "turret", "tech-lab", "airpad", "fab-plant", "depot", "sam-site"],
    harvesters: 4,
    assaultValue: 2000,
    harassGroup: 2,
    airOnly: true,
    bayVsArmour: true
  },
  /**
   * Armoured column: rushes the Tech Lab (right after a turret) for Mastodons,
   * Lancers and Mortars, and an Assembly Bay for the Rocket Squads that
   * escort the Mastodons. (Waves at 1400: at 1500 it won 72–76% of
   * tools/pacing.ts games once infantry was in, at 1800 82%, at 1300 58%.)
   */
  ironclad: {
    name: "ironclad",
    label: "Ironclad",
    buildOrder: ["fab-plant", "turret", "tech-lab", "assembly-bay", "airpad", "depot", "fab-plant", "sam-site"],
    harvesters: 4,
    assaultValue: 1400,
    harassGroup: 3,
    heavy: true,
    escorts: 1
  }
};

export const DIFFICULTY: Record<
  Difficulty,
  {
    label: string; interval: number; incomeMult: number; extraHarvesters: number; assaultMult: number; harass: boolean;
    /** Personalities this difficulty picks from at random. */
    pool: StrategyName[];
  }
> = {
  easy: {
    label: "Easy", interval: 3.5, incomeMult: 0.75, extraHarvesters: -1, assaultMult: 1.35, harass: false,
    // no Skyforce: its all-air wave at ~3:00 beat a scripted first-week player
    // 11 games in 15 on Easy (tools/beginner.ts); the other three lost 6 in 45
    pool: ["balanced", "rush", "airswarm"]
  },
  normal: {
    label: "Normal", interval: 2, incomeMult: 1, extraHarvesters: 0, assaultMult: 1, harass: true,
    pool: ["balanced", "rush", "airswarm", "boom", "skyforce", "ironclad"]
  },
  hard: {
    label: "Hard", interval: 1.2, incomeMult: 1.3, extraHarvesters: 1, assaultMult: 0.9, harass: true,
    pool: ["balanced", "airswarm", "boom", "ironclad"]
  }
};

export interface AiState {
  mode: AiMode;
  strategy: Strategy;
  difficulty: Difficulty;
  lastDecisionTick: number;
  /** Rolling estimate of enemy force composition, from what we've seen. */
  seenAir: number;
  seenGround: number;
  /** Heavily armoured enemy ground units seen (mastodons, harvesters don't count). */
  seenHeavy: number;
  /** Enemy anti-air seen recently, in Flak Crawlers (intel.ts aaWeight: a Trooper Squad is 0.2). */
  seenAA: number;
  /** Enemy robot infantry squads seen recently. */
  seenInfantry: number;
  /** Tick the last scout was ordered (scouts are cheap but not free). */
  lastScoutTick: number;
  scoutLeg: number;
  /** Deterministic RNG state for tie-breaks. */
  rng: number;
  /** Extra SAM sites wanted in response to enemy air. */
  extraSams: number;
  /** Extra turrets wanted in response to enemy infantry. */
  extraTurrets: number;
  /** Extra production buildings wanted because scrap is piling up. */
  extraProduction: number;
  /** Depot build order entries we gave up on (no useful spot). */
  skippedDepots: number;
  /** Army value when the current wave launched (for retreat decisions). */
  waveValue: number;
  /**
   * A free-for-all: the rival this commander is out to beat (pickFocus), and
   * the tick it looks again. Absent in a duel: there is only one.
   */
  focus?: Faction | null;
  focusUntil?: number;
}

/**
 * Pass a strategy for deterministic behaviour (tests); omit for random.
 * `tweak` overrides parts of the personality (Ops: a commander that never
 * attacks gets `assaultValue: Infinity, harassGroup: Infinity`).
 */
export function createAiState(strategy?: StrategyName, difficulty: Difficulty = "normal", seed?: number, tweak?: Partial<Strategy>): AiState {
  const names = DIFFICULTY[difficulty].pool;
  const picked = strategy ?? names[Math.floor(Math.random() * names.length)]!;
  return {
    mode: "buildup",
    strategy: tweak ? { ...STRATEGIES[picked], ...tweak } : STRATEGIES[picked],
    difficulty,
    lastDecisionTick: -1000,
    seenAir: 0,
    seenGround: 0,
    seenHeavy: 0,
    seenAA: 0,
    seenInfantry: 0,
    lastScoutTick: -1e9,
    scoutLeg: 0,
    rng: seed ?? 12345,
    extraSams: 0,
    extraTurrets: 0,
    extraProduction: 0,
    skippedDepots: 0,
    waveValue: 0
  };
}
