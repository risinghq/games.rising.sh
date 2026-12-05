import type { JudgeRow } from "./types.js";
import { table } from "./types.js";

// ------------------------------------------------------------ §8 the weigh-off
export const weighoff = {
  eveSeconds: { y1: 10, later: 25 },
  dawnSeconds: 4,
  lift: {
    beats: 4,
    neighbourPer: 15,
    minNeighbours: 6,
    ring: 0.9,
    ringPer500: 0.1,
    perfect: 0.08,
    good: 0.2,
    scuffAt: 2,
    crackChance: 0.15,
    cavityShare: 1 / 3,
    forklift: 200,
    forkliftFrom: 2,
    ringFrom: 3,
    autoRisk: 0.003,
  },
  reveal: {
    readCard: 3,
    lower: 3,
    count: 7,
    countTo: 0.85,
    crawlMs: 40,
    stall: 1,
    lock: 2,
    board: 3,
  },
  rivalSeconds: [5, 8],
  rivalSkipFrom: 2,
  rivalDigitsMs: 2800, // a rival weigh-in: digits climb for 2.8 s, then a Next pumpkin button
  nightWatch: {
    seconds: 15,
    pairs: 8,
    visible: 1.4,
    visibleY4: 1.1,
    free: 2,
    mustache: 6,
    interest: { base: 0.3, crier: 0.3, fish: 0.2, top2: 0.2 },
    floodlights: 2,
    mavis: 0.8,
    mavisNap: 0.1,
  },
  pretty: {
    colour: { O: 1.0, S: 0.75, T: 0.45, W: 0.7, striped: 0.85 },
    shape: { tall: 0.8, round: 1.0, flat: 0.4 },
    // big ones slump (design -0.05 per 300 lb over 1,200): from 900 lb, -0.08 per 100 lb, so a Heaviest winner is rarely the
    // prettiest (Double Crown was 4% of Balanced years against a 5% cap and 27% of careers by Y8: no holy grail)
    symmetry: {
      base: 0.7,
      rotated: 0.25,
      flatBottom: -0.2,
      roundCull: 0.1,
      heavy: -0.1,
      slumpPer: 100,
      slumpFrom: 900,
      slump: -0.08,
    },
    stem: { base: 1.0, stump: 0.8, crack: 0.3 },
    scars: { sunscald: 1, crack: 2, heist: 1, scuff: 1 },
    scarK: 0.6,
    rivalSd: 2.0, // design 1.5: with year-1 scars Grandpa's line won 11%, under the design's own 15-20%
    judges: {
      ...table<JudgeRow>()({
        mayor: { colour: 2 },
        edna: { shape: 2, shapes: { tall: 1.0, round: 0.6, flat: 0.2 } },
        sasha: { evenness: 1.5, symmetry: 1.5 },
        vance: { stem: 3 },
      }),
      guestFromYear: 3,
      moss: { asleep: 0.5, scores: [5.0, 9.5] },
    },
  },
  y1Pretty: { you: 24, vale: 25.5, winChance: [0.15, 0.2] },
  // [weighoff slice] additions
  dawnMinute: 360, // the clock reads 6:00 am on weigh-off morning
  rivalTape: 0.045, // rivals' own tape vs their true weight (yours averages ~4%)
  gag: { W: { 1: 147, 2: 2, 3: 46, 4: 61 }, beauty: 0.4 }, // the raccoons' disguises weigh what they weigh; legit beauty Y5+
  lift2: { minRing: 0.45, gap: 0.55, mavisBeat: 2, lead: 0.9 }, // ring floor, pause between beats, Mavis plays dead on beat 3
  brow: { up: 1, slight: 2 }, // his eyebrow: her published estimate tops the field / is second
  verdict: { heavy: 0.03, light: -0.03 }, // "Dense. Like my patience." / "Air. Mostly air."
  forkliftCard: "Sep 25", // the Y2+ September prep card offering the forklift
  scouts: { rate: 0.3 }, // heist_scouts per eligible October weekday (once a year)
  // the Night Watch layout: 8 spots around the giant corner (x, y, z, where), the first pair at 0.8 s, then every 1.75 s
  nightWatchLayout: {
    first: 0.8,
    gap: 1.75,
    jitter: 0.35,
    spots: [
      [-19.0, 0.5, 7.4, "hedge"],
      [-18.9, 0.5, 11.2, "hedge"],
      [-17.4, 0.45, 13.9, "fence"],
      [-13.6, 0.45, 13.8, "hay"],
      [-11.6, 0.5, 11.4, "corn"],
      [-11.5, 0.5, 7.2, "corn"],
      [-13.4, 0.45, 4.4, "hay"],
      [-17.6, 0.45, 4.6, "fence"],
      [-12.2, 0.55, 9.3, "corn"],
      [-18.6, 0.55, 9.2, "hedge"],
    ] satisfies [number, number, number, string][],
  },
  reveal2: { stall: 1000, chartFlash: 900, hundredHaptic: 18 }, // ms: the stall short of the chart, CHART! flash, haptic per hundred
  photo: { w: 240, h: 180 },
};
