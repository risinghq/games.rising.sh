// The ten species, keyed by name. Each lives in its own file beside this one.
import type { Look, Species } from "./types.js";
import { possum } from "./possum.js";
import { skunk } from "./skunk.js";
import { raccoon } from "./raccoon.js";
import { beaver } from "./beaver.js";
import { coyote } from "./coyote.js";
import { fox } from "./fox.js";
import { owl } from "./owl.js";
import { pelican } from "./pelican.js";
import { otter } from "./otter.js";
import { seal } from "./seal.js";

export type { Look, Mat, Species } from "./types.js";

export const SPECIES_KEYS = [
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
];

export const SPECIES = {
  possum,
  skunk,
  raccoon,
  beaver,
  coyote,
  fox,
  owl,
  pelican,
  otter,
  seal,
};

const SPECIES_BY_KEY: Record<string, Species> = SPECIES;
export const speciesOf = (key: string | undefined) =>
  key === undefined ? undefined : SPECIES_BY_KEY[key];

/** The species' settled look: its coat and colour overrides applied. */
export function resolveLook(s: Species, species: string): Look {
  if (s.fur === undefined) throw new Error(`${species} has no fur colour`);
  return { ...s, fur: s.fur };
}
