import type { DiffKind } from "../types.js";
import { BRANCH_KINDS } from "./branch.js";
import { FRUIT_KINDS } from "./fruit.js";
import { TRUNK_KINDS } from "./trunk.js";
import { PERCHED_KINDS } from "./perched.js";
import { HANGING_KINDS } from "./hanging.js";
import { GROUND_KINDS } from "./ground.js";

/* Every kind of difference, by name. The key order is the order a level's
   seeded draw walks them, so changing it changes every level. */
const BY_NAME: Record<string, DiffKind> = {
  ...BRANCH_KINDS,
  ...FRUIT_KINDS,
  ...TRUNK_KINDS,
  ...PERCHED_KINDS,
  ...HANGING_KINDS,
  ...GROUND_KINDS,
};

const ORDER = [
  "absent",
  "wayward",
  "snapped",
  "knothole",
  "burl",
  "lichen",
  "heart",
  "snail",
  "birdhouse",
  "shaken",
  "bare",
  "turn",
  "blossom",
  "fruit",
  "extrafruit",
  "mistletoe",
  "bird",
  "owl",
  "squirrel",
  "nest",
  "butterfly",
  "web",
  "kite",
  "swing",
  "lantern",
  "chime",
  "ribbon",
  "door",
  "mushrooms",
  "flowers",
  "root",
];

export const DIFF: Record<string, DiffKind> = Object.fromEntries(
  ORDER.map((k) => [k, BY_NAME[k]!]),
);
