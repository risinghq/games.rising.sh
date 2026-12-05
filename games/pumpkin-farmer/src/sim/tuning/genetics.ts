import type { Colour, Founder } from "./types.js";
import { table } from "./types.js";
import type { Haplotype } from "../state.js";

// ------------------------------------------------------------ §6 seeds and genetics
export const genetics = {
  loci: ["S1", "COL", "S2", "DEN", "S3", "EVN", "TGH", "SHP"],
  link: [0.15, 0.5, 0.5, 0.5, 0.2, 0.5, 0.5], // recombination fraction to the next locus
  colours: ["O", "S", "T", "W"] satisfies Colour[], // dominance O > S > T > W
  pot: {
    base: 500,
    perSize: 60,
    colour: { O: 0, S: 40, T: 80, W: 40 },
    shape: { tall: -40, round: 0, flat: 80 },
  },
  tgh: [1.6, 1.3, 1.0, 0.8, 0.6], // stress multiplier by TGH sum 0..4
  mutate: { step: 0.02, white: 0.004, stripe: 0.002 },
  grandpa: {
    a: [1, "O", 1, 1, 1, 2, 1, "t"] satisfies Haplotype,
    b: [2, "T", 1, 2, 0, 1, 1, "f"] satisfies Haplotype,
    F: 0.125,
    pot: 828,
  },
  // Founder lines. Allele mean m = (W_line - 500 - 60 h) / 360. Each haplotype is "heavy" with chance h: it carries
  // high S1 in phase with a pale colour (heavyCol) and high S3 in phase with low EVN, so heavy-vs-pretty is built in.
  // col: colour weights of light haplotypes; t: chance of a tall SHP allele [light, heavy]; tgh/evn/den: allele means.
  founders: table<Founder>()({
    vance: {
      h: 0.5,
      W: 950,
      col: { O: 0.55, S: 0.45 },
      heavyCol: { T: 0.6, S: 0.4 },
      t: [0.5, 0.4],
      tgh: 1,
      evn: 2,
      den: 1.8,
      note: "pale-ish, round",
    },
    tom: {
      h: 0.9,
      W: 900,
      col: { O: 1 },
      heavyCol: { T: 0.75, S: 0.25 },
      t: [0.35, 0.2],
      tgh: 0.3,
      evn: 1.6,
      den: 1.2,
      note: "tan, flat, TGH low",
    },
    mavis: {
      h: 0.5,
      W: 850,
      col: { O: 0.8, S: 0.2 },
      heavyCol: { T: 0.7, S: 0.3 },
      t: [0.5, 0.35],
      tgh: 1,
      evn: 1.8,
      den: 1.5,
    },
    hoot: {
      h: 0.2,
      W: 760,
      col: { O: 1 },
      heavyCol: { T: 0.5, O: 0.5 },
      t: [0.85, 0.6],
      tgh: 1,
      evn: 2.1,
      den: 1.5,
      note: "orange, tall",
    },
    vale: {
      h: 0.0,
      W: 540,
      col: { O: 1 },
      heavyCol: { O: 1 },
      t: [0.8, 0.8],
      tgh: 1,
      evn: 2.7,
      den: 1.5,
      note: "orange, even, tall",
    },
    // ferry: the chance her pollen reaches the Grange in a winter (from Y4), so the legend's genes land in a different year
    // on every farm (one cross used to jump the Balanced breeder +23% in Y5 and hand it the record by Y8 in 64% of careers)
    lindqvist: {
      h: 0.6,
      W: 2105,
      fromYear: 4,
      ferry: 0.7,
      col: { S: 0.6, O: 0.4 },
      heavyCol: { T: 0.7, S: 0.3 },
      t: [0.3, 0.1],
      tgh: 1.1,
      evn: 1.6,
      den: 1.8,
      note: "huge, tan-salmon, flat",
    },
    // the Cove pool: open pollination's fathers, a weak and varied founder mix split into sub-lines so that open
    // pollinating year after year rarely meets the same family twice (F stays near 0)
    // W (design 900): open pollination is a safe step, not a road to the record, and a Grange line beats it in Y2
    cove: {
      h: 0.3,
      W: 780,
      sizeSd: 0.9,
      subLines: 8,
      col: { O: 0.75, S: 0.2, W: 0.05 },
      heavyCol: { T: 0.6, S: 0.4 },
      t: [0.5, 0.4],
      tgh: 1,
      evn: 1.7,
      den: 1.5,
      note: "the Cove pool",
    },
    mystery: {
      h: 0.4,
      W: [550, 1250],
      sizeSd: 1.0,
      col: { O: 0.5, S: 0.2, T: 0.2, W: 0.1 },
      heavyCol: { T: 0.6, W: 0.4 },
      t: [0.5, 0.3],
      tgh: 1,
      evn: 1.5,
      den: 1.5,
      note: "from a trench coat",
    },
  }),
  founderDiv: 360,
  heavyShift: 0.5,
  sizeSd: 1.0,
  evnHeavy: -0.9,
  hybridVigour: 1.03,
  hybridOverlap: 0.1,
  inbredBadge: 0.4,
  plumpCorr: 0.3,
  plump: { noise: 3.2, cut: 1.4, centre: 6, scale: 1.4 }, // hint score = (sizeSum - centre)/scale + N(0, noise); |score| > cut
  grange: {
    lots: 3,
    pollen: 3,
    mystery: 20,
    fromYear: 2,
    seedK: 80,
    pollenK: 0.4,
    lotSeeds: 3,
  }, // seed = round5(80 (W/1000)^3)
  sales: { fromYear: 3, max: 3, k: 0.4, place: [2, 1.5, 1.2] },
  inbreeding: 0.3, // POT_eff x (1 - 0.3 F)
  regress: { mean: 900, h2: 0.45 }, // Grange genomes breed like mean + h2 (W - mean): seeds carry the line, not the luck
};
