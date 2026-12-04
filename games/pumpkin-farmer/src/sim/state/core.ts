// Run-wide state: meta, rng, the clock, reputation and preferences.
import type { T } from '../tuning.js';

/** A feed plan: none, kelp, fish or both. */
export type FeedId = keyof typeof T.giant.feed;

export interface Meta {
  species: string;
  surname: string;
  farmName: string;
  firstPlay: boolean;
}

/** One seeded stream; see rng.ts. */
export interface Rng {
  s: number;
}

export interface Clock {
  year: number;
  day: number;
  minute: number;
  phase: string;
  sub: string | null;
  speed: number;
  prevSpeed: number;
  dayFrac: number;
  clock1x: number;
  acc: number;
  skipTo: number | null;
  /** A hands-on close-up holding the clock. Saved as null. */
  hands: { verb: string; at: number } | null;
}

export interface Rep {
  R: number;
  buzz: number;
}

export interface Prefs {
  autoSlowCreaks: boolean;
  relaxedRegister: boolean;
}
