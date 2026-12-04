import type { PerMonth, FogWord, Archetype } from './types.js';
import { table } from './types.js';

// ------------------------------------------------------------ §5 Marlene
export const weather = {
  mu: { Apr: 0.45, May: 0.55, Jun: 0.66, Jul: 0.70, Aug: 0.62, Sep: 0.36, Oct: 0.42 } as PerMonth,
  phi: 0.65, sigma: 0.17,                       // AR(1) persistence and daily noise
  heatStart: { Apr: 0, May: 0, Jun: 0.005, Jul: 0.01, Aug: 0.02, Sep: 0.04, Oct: 0.04 } as PerMonth,
  heatDays: [2, 3] as [number, number],         // 50/50
  heatF: 0.10,                                  // while on, f = min(f, 0.10)
  rain: { Apr: 0.10, May: 0.06, Jun: 0, Jul: 0, Aug: 0, Sep: 0, Oct: 0.06 } as PerMonth,
  rainF: 0.75,                                  // on rain days f = max(f, 0.75)
  archetypes: table<Archetype>()({              // "Marlene's mood", drawn from Y3; Y1-Y2 are normal
    normal: { p: 0.5, b: 0 },
    fog: { p: 0.2, b: 0.10 },
    vacation: { p: 0.2, b: -0.15, heatMul: 2 },
    wild: { p: 0.1, b: 0, sigma: 0.24, rainMul: 2 },
  }),
  archetypeFromYear: 3,
  hintAccuracy: 0.7,                            // Old Moss's Almanac hint
  y1: {                                         // year-1 scripting
    heat: ['Aug 11', 'Aug 12', 'Aug 13'],       // shade intro
    noRandomHeatBefore: 'Aug 11',               // heat never arrives before the shade intro (interpretation)
    kelp: 'Aug 18',                             // scripted kelp wash-up (giant slice fires it)
    calm: ['Oct 3', 'Oct 4'], calmF: [0.35, 0.6] as [number, number], // calm first weekend
    heatW3: ['Oct 16', 'Oct 17'],               // W3 Saturday is a heat wave (Route 46 intro)
  },
  words: [[0.25, 'Out', "Marlene's out"], [0.5, 'Patchy', ''], [0.75, 'In', "Marlene's in"], [Infinity, 'Sulking', "Marlene's sulking"]] as
    [lim: number, word: FogWord, line: string][],
  heatLine: 'Heat over the hill',
  // days: one entry per forecast day k = 1..3, its noise sd and the chance a real heat or rain day is called
  forecast: { days: [{ sd: 0.08, hit: 0.8 }, { sd: 0.14, hit: 0.65 }, { sd: 0.20, hit: 0.5 }], falseAlarm: 0.05 },
  inThreshold: 0.5,                             // Crier: "Marlene was in on 71% of days" (f > 0.5)
  burnOff: 0.1,                                 // cosmetic morning burn-off on weekend days, fades by noon
  revealThicken: 0.2, easeSeconds: 1,
  // effects on other systems (§5 table); owning slices read these
  effects: {
    cosyF: 0.7, goldenF: 0.3, goldenAt: 900, goldenChance: 0.5, peaSoupF: 0.85,
    beesFlyF: 0.6, honeyF: 0.5, swarmF: 0.4, whaleF: 0.5, quarterSunF: 0.08,
    sunscaldF: 0.2, pollinateFogF: 0.5,
  },
};
