import type { HireRow } from './types.js';

export const hires = {
  // Dez $300 (design $400) and Bea $200 (design $450): at $400 / $300 they lost $170-430 a season for everyone but a Lazy
  // stand (Dez) or a Novice (Bea), and most for the Operator who hires both. Now Dez is about even for a Realistic player
  // and Bea pays a Novice; both still cost an Attentive one (§9: "attentive manual play stays better").
  dez: { price: 300, from: 2, rate: 8, wander: 0.08 },             // cashier: 1 family / 8 ticks
  bea: { price: 200, from: 2, overnight: 40, tripTicks: 40, below: 0.3 }, // never Sundays; cuts what would go soft nightly
  howie: { price: 250, from: 3, spaces: 4, patience: 1.5 },        // design $350: he pays only on traffic-heavy weekends
  mavis: { price: 300, from: 3, catch: 0.8, naps: 0.1 },
  ladybug: { price: 300, from: 3, clears: 0.4 },
} satisfies Record<string, HireRow>;
