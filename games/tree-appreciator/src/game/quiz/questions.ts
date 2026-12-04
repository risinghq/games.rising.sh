import type { Side } from "../../differences/types.js";
import type { Tree, TreeOptions } from "../../types.js";
import { DEG, type RNG } from "../../util.js";

/* The comparisons a connoisseur's round can ask. Each kind builds two trees
   that differ in one way, and says which of them answers the question. */
export interface QuizMake {
  /** How the generator should treat each tree. */
  opts: [TreeOptions, TreeOptions];
  /** The index of the right tree; -1 when the two are equal. */
  ans: number;
  /** Birds to place on each tree. */
  birds?: [number, number];
  /** Names the right side, e.g. "The left tree is about 12 percent taller." */
  fact: (side: string) => string;
}

export interface QuizQuestion {
  id: string;
  q: string;
  species: readonly string[];
  /** Asks about leaves, so a winter round skips it. */
  leafy?: boolean;
  birds?: boolean;
  make: (r: RNG) => QuizMake;
}

/** The round being played. */
export interface QuizRound {
  season: string;
  mood: string;
  r: RNG;
  kinds: QuizQuestion[];
  i: number;
  right: number;
  pts: number;
  /** The side that answers the current question; null when either is right. */
  answer: Side | null;
  fact: ((side: string) => string) | null;
  /** The current pair, so the round can end by blowing the leaves off one. */
  T: [Tree, Tree] | null;
  /** When the current question opened, and the seconds it allows. */
  t0: number;
  limit: number;
}

const percent = (k: number): number => Math.round((k - 1) * 100);

export const QUIZ_KINDS: readonly QuizQuestion[] = [
  {
    id: "taller",
    q: "Which tree is taller?",
    species: [
      "oak",
      "maple",
      "birch",
      "fir",
      "ginkgo",
      "cherry",
      "acacia",
      "baobab",
      "juniper",
      "jacaranda",
    ],
    make: (r) => {
      const k = r.range(1.1, 1.15);
      return {
        opts: [{ heightScale: 1 }, { heightScale: k }],
        ans: 1,
        fact: (s) => `The ${s} tree is about ${percent(k)} percent taller.`,
      };
    },
  },
  {
    id: "wider",
    q: "Which crown is wider?",
    species: [
      "oak",
      "cherry",
      "acacia",
      "apple",
      "willow",
      "jacaranda",
      "maple",
    ],
    make: (r) => {
      const k = r.range(1.2, 1.28);
      return {
        opts: [{ spreadScale: 1 }, { spreadScale: k }],
        ans: 1,
        fact: (s) =>
          `The ${s} tree's boughs reach about ${percent(k)} percent further.`,
      };
    },
  },
  {
    id: "lean",
    q: "Which tree leans further?",
    species: ["juniper", "birch", "fir", "oak", "acacia", "ginkgo"],
    make: (r) => {
      const k = r.range(0.14, 0.19),
        az = (r.sign() * Math.PI) / 2 + r.range(-0.25, 0.25);
      return {
        opts: [
          { leanExtra: 0, leanAz: az },
          { leanExtra: k, leanAz: az },
        ],
        ans: 1,
        fact: (s) =>
          `The ${s} tree leans about ${Math.round(k / DEG)} degrees more.`,
      };
    },
  },
  {
    id: "fuller",
    q: "Which tree is in fuller leaf?",
    species: ["oak", "maple", "birch", "ginkgo", "cherry", "apple", "willow"],
    leafy: true,
    make: (r) => {
      const k = r.range(0.5, 0.6);
      return {
        opts: [{ leafDensity: 1 }, { leafDensity: k }],
        ans: 0,
        fact: (s) => `The ${s} tree carries nearly twice the leaves.`,
      };
    },
  },
  {
    id: "forked",
    q: "Which trunk divides in two?",
    species: [
      "oak",
      "maple",
      "birch",
      "ginkgo",
      "willow",
      "cherry",
      "acacia",
      "jacaranda",
    ],
    make: () => ({
      opts: [{ noFork: true }, { forceFork: true }],
      ans: 1,
      fact: (s) =>
        `The ${s} tree's trunk splits into leaders; the other keeps a single stem.`,
    }),
  },
  {
    id: "birds",
    q: "Which tree has more birds?",
    species: [
      "oak",
      "maple",
      "apple",
      "cherry",
      "acacia",
      "fir",
      "birch",
      "jacaranda",
    ],
    birds: true,
    make: (r) => {
      const a = r.int(2, 3);
      return {
        opts: [{}, {}],
        birds: [a, a + 1],
        ans: 1,
        fact: (s) => `The ${s} tree has ${a + 1} birds to the other's ${a}.`,
      };
    },
  },
];
