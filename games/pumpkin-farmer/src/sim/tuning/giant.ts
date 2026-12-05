import type { FeedRow } from "./types.js";
import { table } from "./types.js";

// ------------------------------------------------------------ §6 the giant pumpkin
export const giant = {
  germination: 0.95,
  backupDelay: 4, // Y1 scripted to succeed
  transplant: "May 6",
  preSet: { base: 0.96, water: 0.04, kelp: 0.015 }, // preSet = 0.96 + 0.04 goodWaterFrac + 0.015 kelpFrac (design 0.03: lazy care sat at the -10% edge)
  firstFlower: ["Jul 1", 3] satisfies [string, number], // ~Jul 1 +/- 3
  dawns: 6,
  failedSetDelay: 3,
  beesAfterDawns: 5,
  // [C] pollination (plan §3.12, rulings R5): the bees come out by the fog (8 on a clear dawn, 1 when f >= beesOutF) and take
  // 92% / 50%; your own paws (self, a cross, a sib) take 80% any dawn. Reading the bees beats always trusting them.
  set: {
    bees: { clear: 0.92, fog: 0.5 },
    paws: 0.8,
    beesOutF: 0.6,
    beesShown: [8, 0.15] satisfies [number, number],
  },
  cullAfter: 10,
  rotateWindow: [5, 25] satisfies [number, number],
  rotateFromYear: 2,
  regime: { light: 0.45, normal: 0.62, heavy: 0.82, maxRefill: 0.22 },
  soak: 0.35,
  swing: { rise: 0.25, days: 3, mul: 3 },
  feedResumeDays: 7, // feed switched off for want of cash comes back on once a week of it is in the tin
  feed: table<FeedRow>()({
    none: { cost: 0, mul: 1 },
    kelp: { cost: 2, mul: 1.05 },
    fish: { cost: 4, mul: 1.09, fromYear: 2 },
    both: { cost: 6, mul: 1.12, fromYear: 2 },
  }),
  kelpDensity: 0.012,
  fishStress: 1.25,
  fishHeist: 0.2,
  fishSkunkSat: 3,
  // [C] upFog: the sail up on a foggy day (f > fogF) costs growth (plan §3.12 retune 1: "always up" loses to "by forecast")
  shade: {
    upGrowth: 0.96,
    upFog: 0.9,
    fogF: 0.5,
    heatDownGrowth: 0.75,
    heatDownStress: 2.5,
    sunscald: 0.04,
    maxScald: 3,
    scaldFrom: "Aug 1",
  },
  rotate: {
    symmetry: 0.25,
    crack: 0.01,
    crackPer100: 0.01,
    growth: 0.5,
    stem: 0.3,
  },
  treat: { cost: 20, cavity: 0.25, treated: 0.1 },
  vigorSd: 0.08,
  // risk dial (wave 3): the stump cull was a losing bet (design 1.04 growth for x1.6 stress put greedy-stump 14% under the
  // safe styles' EV); it is now a gamble on looks (stem 0.8 for Prettiest) for a little growth
  // [C] stumpStress 1.0 -> 1.35 (plan §3.12 retune 2): "creaks more" is true, and the stump stops winning 78% of seeds
  cull: { safe: 1.0, stump: 1.03, round: 0.97, twins: 1.06, stumpStress: 1.35 },
  logistic: { k: 0.085, mid: 55 }, // L(t) = 1 / (1 + e^(-0.085 (t - 55)))
  slowdown: { from: "Sep 20", to: "Oct 20", floor: 0.3 },
  qNoise: 0.05,
  water: [
    [0.25, 0.5],
    [0.45, 0.85],
  ] satisfies [[number, number], [number, number]], // C_water below 0.25 -> 0.5; below 0.45 -> 0.85; else 0.95 + 0.15 min(1, (m - .45)/.40)
  waterTop: { base: 0.95, add: 0.14, from: 0.45, span: 0.4 }, // add (design 0.15): intact Heavy sat at +5.4% of a +3-6% band
  light: { k: 0.12, mid: 0.5 },
  cracked: 0.6,
  peakDiv: 4, // peakGain = POT x 0.085 / 4
  moisture: { base: 0.06, sun: 0.1, growth: 0.05, heat: 0.08, rain: 0.3 },
  stress: {
    dry: [0.5, 0.16] satisfies [number, number],
    mid: [0.72, 0.35] satisfies [number, number],
    wetSlope: 3.5,
    fog: 0.3,
    F: 0.5,
    cap: 3,
  }, // dry (design .12): Light split 0.8% against a 0.5% floor
  // two-stage creaks. Design: base .045, split [.03, .12], heal [.40, .30]; retuned so most Balanced years have a creak
  // (design §14 >= 70%) while the split bands hold: more creaks, each a little more forgiving at low stress.
  creak: {
    fromT: 15,
    base: 0.13,
    split: [0.0, 0.1] satisfies [number, number],
    heal: [0.5, 0.25] satisfies [number, number],
  },
  split: { blowout: 0.4, crackScars: 2, cavity: 0.25, seedsAfter: 60 },
  softSpot: { rate: 0.0004, from: "Oct 1" },
  ott: { a: 5.8e-5, b: 2.87, noise: 0.006, round: 0.5, drift: 0.85 }, // drift: share of the tape error that wanders weekly
  rho: { den: 0.015, offset: 0, kelp: 0.012, heavy: -0.02, sd: 0.05 }, // offset (design -.005) 0: neutral care reveals heavy ~50% of the time
  rituals: {
    weeks: 0.8,
    radioDays: 0.8,
    moonCycle: 29.5,
    moonWindow: 1,
    hintsPerYear: 2,
    hintRight: 0.5,
  },
  secret: { growth: 1.02, creak: 0.85, rho: 0.015 },
  // [C] buzzWeekends: telling buys buzz for W1 and W2 only (plan §3.12 retune 4): more folks early, so have pumpkins for them
  crier: {
    buzz: 0.1,
    buzzWeekends: 2,
    gawk: 0.1,
    gawkSat: 5,
    gawkEst: 1000,
    heist: 0.3,
  },
  nameMax: 18,
  nameChoices: 3,
  tin: { mother: 1147, year: "'98", seeds: 2 },
  lotSize: 6,
  soaker: 400,
  knockCorr: 0.5,
  // slice additions: the seed's first weeks, pacing guards and small feedback thresholds
  germDays: 3,
  autoStart: 7,
  vineAfter: 18,
  minFlowerAfter: 30,
  maxSetFails: 3,
  cablesDays: 7,
  cablesPot: 1.03,
  soakerRefill: 0.35, // the soaker hose holds the target (no swings from regimen changes)
  practice: { heal: 0.5, maxDays: 3 }, // the year-1 practice creak always heals
  knock: { rhoSd: 0.055, k: 2.2, range: [0.7, 1.3] satisfies [number, number] }, // pitch = 1 - k (rho - 1 + noise); denser thunks deeper
  thirsty: [0.25, 0.35] satisfies [number, number], // alert under, re-arm over
  vigorHint: [0.96, 1.04] satisfies [number, number], // "so-so" under, "vigorous" over
  tips: { firstY1: "Jun 10", first: "Apr 20" }, // Old Moss's first tip of the year (Y1: after he appears)
  goodWater: [0.45, 0.85] satisfies [number, number], // a "good water" day before set (preSet)
  regimeStepDays: 3, // bots step back up gently after a creak heals
  // [C] Moving Day (plan §3.11, rulings R7): she roots in 1, 3 or 5 days by that morning's actual fog (clear / patchy /
  // foggy); her first flower moves by rootDays + flowerShift, and her potential moves by sulkPot a day either side of
  // pivot root days: a clear move (+1 leaf, a head start) is +2.5%, a patchy one -2.5%, a foggy one -7.5% (the shock of a
  // cold move: what makes the forecast read worth pounds at the scale, tests/balance/choices.test.js). pivot is the
  // root days a forecast reader gets on average (2.0 over 200 springs), so reading Hal costs nothing over the old fixed
  // May 6 move, and the careers' prizes (tests/balance/economy.test.js) keep their growth
  moving: {
    offer: 3,
    rootDays: [
      [0.5, 1],
      [0.75, 3],
      [Infinity, 5],
    ] satisfies [[number, number], [number, number], [number, number]],
    flowerShift: -2,
    sulkPot: 0.025,
    pivot: 2,
    likely: 0.6,
  },
  // [C] the water dial (plan §3.12): hidden in year 1 until Old Moss's creak lesson, live from Moving Day in years 2+;
  // Soak shows only when she is parched; the tape rests measureEvery days between tapes (rulings R4)
  regimeHiddenUntilCreak: true,
  soakShowBelow: 0.3,
  measureEvery: 3,
  // [C] the germination block: giant/start { file } (a future close-up's filing strokes) moves her up a day early or late
  tinFile: { good: [3, 5] satisfies [number, number], over: 8 },
  // [C] the pace line (plan §3.12): the tape's estimate projected on the public growth curve to the weigh-off, give or take
  // err x the share of her growth still to come, at least min (the tape can't see her density: the scale lands ~5% off
  // the curve all season), rounded to round lb. About 3 weigh-ins in 4 land inside it (tests/balance/choices.test.js)
  pace: { err: 0.15, min: 0.07, round: 10, kelpMin: 10 },
  // [C] Vance's cull receipt waits for her first creak until cullBy; the Notebook keeps 12; a receipt's line is said at
  // most once in `fresh` years (a repeat is filed in the Notebook without a word)
  receipts: { cullBy: "Sep 1", keep: 12, fresh: 3 },
};
