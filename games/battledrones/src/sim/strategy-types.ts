import type { BuildingKind } from "./types";

export type StrategyName =
  | "balanced"
  | "rush"
  | "airswarm"
  | "boom"
  | "skyforce"
  | "ironclad";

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
