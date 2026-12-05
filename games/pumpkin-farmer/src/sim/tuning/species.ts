import type { SpeciesRow } from "./types.js";
import { table } from "./types.js";

export const species = {
  // §7 families; walk and patience multipliers, preference weights
  list: [
    "possum",
    "skunk",
    "raccoon",
    "beaver",
    "coyote",
    "fox",
    "owl",
    "pelican",
    "otter",
    "seal",
  ] as const,
  ...table<SpeciesRow>()({
    possum: {
      walk: 0.75,
      patience: 1.0,
      kidMini: 0.9,
      prefs: { classic: 5, white: 1, warty: 1, cinderella: 1, blue: 1 },
    },
    skunk: {
      walk: 1.0,
      patience: 1.0,
      prefs: { classic: 4, white: 1, warty: 3, cinderella: 1, blue: 1 },
    },
    raccoon: {
      walk: 1.1,
      patience: 1.0,
      prefs: { classic: 3, white: 4, warty: 1, cinderella: 1, blue: 1 },
    },
    beaver: {
      walk: 1.0,
      patience: 1.1,
      tips: [2, 5],
      tipFull: 0.6,
      trucked: 0.4,
      prefs: { classic: 4, white: 1, warty: 1, cinderella: 1, blue: 3 },
    },
    coyote: {
      walk: 1.2,
      patience: 0.8,
      howlSat: 3,
      prefs: { classic: 3, white: 1, warty: 4, cinderella: 1, blue: 1 },
    },
    fox: {
      walk: 1.0,
      patience: 1.0,
      photo: 0.6,
      viral: 2,
      prefs: { classic: 2, white: 3, warty: 1, cinderella: 4, blue: 1 },
    },
    owl: {
      walk: 0.9,
      patience: 1.5,
      from: 900,
      prefs: { classic: 2, white: 1, warty: 3, cinderella: 1, blue: 3 },
    },
    pelican: {
      walk: 0.9,
      patience: 1.0,
      kidMini: 0.75,
      noWagon: true,
      prefs: { classic: 6, white: 1, warty: 1, cinderella: 1, blue: 1 },
    },
    // one pup, riding on mom's chest; two otter families in the patch at once raft up (hold paws): both +raftSat
    otter: {
      walk: 0.9,
      patience: 1.0,
      kids: 1,
      kidMini: 0.9,
      raftSat: 6,
      prefs: { classic: 3, white: 2, warty: 3, cinderella: 1, blue: 2 },
    },
    // harbor seals come by sea: they swim in, flump up the beach and go home rolling their pumpkins in front of them, so
    // they never take a parking space, queue on Route 46 or need a wagon (+seaSat: no parking!). Quick in the water
    // (swim x walk), happy to lie in a long line, bark back at the foghorn like the coyote pups, like them round and
    // grey-blue. (walk 0.7 held the Y4 phone crowd past its band: the flump reads slow, the sim keeps an amble.)
    // haulOut: seal families ashore at once. Seals skip the lot's cap, so each one ashore is an extra family on foot
    // (and a seal walks the whole farm, stand to sea): 3 put 8.2% of Y4 minutes over the phone's 16, 2 5.9%, 1 4.8%.
    seal: {
      walk: 0.9,
      swim: 1.2,
      patience: 1.3,
      barkSat: 3,
      seaSat: 3,
      haulOut: 1,
      noWagon: true,
      prefs: { classic: 4, white: 2, warty: 1, cinderella: 1, blue: 4 },
    },
  }),
  // kids want a mini 60% of the time (design 70%; joeys 90%, chicks 75%): ~1.3 mini wants a family, which one 300-mini row
  // covers in year 1 and two rows cover in the busiest later years
  wants: {
    adultLarge: 0.9,
    two: 0.2,
    kidMini: 0.6,
    weirdFromYear: 2,
    weird: 0.15,
  },
  types: {
    photo: {
      share: 0.15,
      fox: 0.6,
      weights: { white: 2, cinderella: 2 },
      minFull: 0.5,
    },
    dayTripper: { share: 0.4, patience: 0.6, large: 2 }, // heat-wave days only
    seeker: { fromYear: 2, share: 0.1, rows: 3, dwell: 20, minFull: 0.6 },
    oldTimer: {
      fromYear: 2,
      share: 0.1,
      beaver: 0.3,
      owl: 0.3,
      premium: -0.35,
      trucked: 0.35,
    },
    panic: { fromYear: 3 },
  },
  fads: {
    confidence: [0.55, 0.85] satisfies [number, number],
    hold: 1.8,
    priceTolerance: 0.25,
    fizzle: 0.8,
    viral: 0.25,
    viralMul: 1.5,
    viralWeekend: 2,
    reveal: "Jul 1",
  },
};
