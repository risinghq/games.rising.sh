// Portrait keys and their looks (design §11). Gran and the farmer take the player's species.
import { makeFolk } from "./biped.js";
import type { FolkOpts } from "./rig.js";
import { speciesOf } from "./species/index.js";

interface Def extends FolkOpts {
  species: string;
}
export const TOWNSFOLK = {
  farmer: (sp) => ({ species: sp, accessories: ["overalls", "hat"] }),
  gran: (sp) => ({
    species: sp,
    grey: 0.45,
    accessories: ["glasses", ["shawl", { color: 0x9d86b8 }]],
  }),
  moss: () => ({
    species: "possum",
    grey: 0.62,
    accessories: [
      ["cap", { style: "beanie", color: 0x6f8b5a }],
      ["shawl", { color: 0x7d9a6a, pin: 0xa8c6c0 }],
    ],
  }),
  hal: () => ({
    species: "coyote",
    accessories: ["headphones", ["bandana", { color: 0xd9782d }]],
  }),
  mayor: () => ({
    species: "pelican",
    accessories: ["tophat", ["sash", { color: 0xb5543f }]],
  }),
  edna: () => ({
    species: "owl",
    accessories: ["visor", ["glasses", { color: 0xb8913a }]],
  }),
  sasha: () => ({
    species: "fox",
    accessories: [["apron", { color: 0x6f8b7b }]],
  }),
  vance: () => ({
    species: "beaver",
    grey: 0.3,
    accessories: ["flatcap", ["overalls", { color: 0x7a5f4a }]],
  }),
  dez: () => ({
    species: "raccoon",
    scale: 0.92,
    accessories: [
      ["cap", { style: "baseball", color: 0xb5543f, back: true }],
      ["apron", { color: 0x8fb9b1 }],
    ],
  }),
  bea: () => ({
    species: "beaver",
    accessories: [
      ["cap", { style: "hard", color: 0xe5c66b }],
      ["bandana", { color: 0x6f8b7b }],
    ],
  }),
  howie: () => ({
    species: "coyote",
    accessories: ["vest", ["cap", { style: "baseball", color: 0x34445a }]],
  }),
  mavis: () => ({
    species: "possum",
    accessories: [["cap", { style: "police", color: 0x34445a }], "flashlight"],
  }),
  ladybug: () => ({
    species: "fox",
    accessories: [["hat", { color: 0xc4432f, band: 0x2d2a28, spots: true }]],
  }),
  vale: () => ({
    species: "fox",
    accessories: [["sash", { color: 0xd98aa0 }]],
  }),
  hoot: () => ({
    species: "owl",
    grey: 0.25,
    accessories: [
      ["glasses", { color: 0xb8913a }],
      ["bandana", { color: 0x34445a }],
    ],
  }),
  bigtom: () => ({
    species: "coyote",
    accessories: [["hat", { color: 0x7a5f4a, band: 0x3a302a }]],
  }),
  lindqvist: () => ({
    species: "skunk",
    accessories: [["shawl", { color: 0xa8c6c0 }], "glasses"],
  }),
  possumMom: () => ({ species: "possum" }),
} satisfies Record<string, (species: string) => Def>;
const TOWNSFOLK_BY_KEY: Record<string, (species: string) => Def> = TOWNSFOLK;
export function makeTownsfolk(key: string, playerSpecies = "possum") {
  const def = TOWNSFOLK_BY_KEY[key]?.(playerSpecies) ?? {
    species: speciesOf(key) ? key : "possum",
  };
  const f = makeFolk(def.species, def);
  f.key = key;
  return f;
}
