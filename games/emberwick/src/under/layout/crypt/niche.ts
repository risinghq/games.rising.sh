// ---- the two niches of bones ----
import { PI, R, pick } from "../../../core/shared.js";
import { PAT } from "../../../core/materials/pattern_ids_uniforms.js";
import { box, lathe } from "../../../core/geometry/primitives.js";
import { bones, skull } from "../../props/remains.js";
import { CRYPT_NICHE_X, STONE_PALE } from "./layout.js";

const NICHE_SHELF_HEIGHTS = [0.45, 1.25];
const NICHE_SHELF = { width: 1.5, thickness: 0.08, depth: 0.5 };
const NICHE_SHELF_SLOTS = 3;
const NICHE_SLOT_FIRST_X = 5.55;
const NICHE_SLOT_SPACING = 0.55;
const NICHE_CENTER_OFFSET_Z = 3.25;
const NICHE_BONES_OFFSET_Z = 2.6;
const NICHE_SKULL_CHANCE = 0.5;
const URN_COLORS = [0x8a6a4a, 0x6a5a4a, 0x9a8a6a];
const URN_PROFILE: [number, number][] = [
  [0.001, 0],
  [0.1, 0],
  [0.14, 0.12],
  [0.1, 0.26],
  [0.07, 0.3],
  [0.001, 0.3],
];
const URN_SIDES = 9;

// Shelves of bones and the founders' urns. Each slot draws one random number.
export function furnishNiche(dx: number, dz: number, side: number) {
  const nicheZ = dz + side * NICHE_CENTER_OFFSET_Z;
  const facing = side > 0 ? PI : 0;
  for (const shelfY of NICHE_SHELF_HEIGHTS) {
    box(
      dx - CRYPT_NICHE_X,
      shelfY,
      nicheZ,
      NICHE_SHELF.width,
      NICHE_SHELF.thickness,
      NICHE_SHELF.depth,
      STONE_PALE,
      PAT.STONE,
    );
    for (let slot = 0; slot < NICHE_SHELF_SLOTS; slot++) {
      const x = dx - NICHE_SLOT_FIRST_X + slot * NICHE_SLOT_SPACING;
      const y = shelfY + NICHE_SHELF.thickness / 2;
      if (R() < NICHE_SKULL_CHANCE) skull(x, y, nicheZ, facing, 1.1);
      else
        lathe(
          x,
          y,
          nicheZ,
          URN_PROFILE,
          URN_SIDES,
          pick(URN_COLORS),
          PAT.NOISE,
        );
    }
  }
  bones(dx - CRYPT_NICHE_X, dz + side * NICHE_BONES_OFFSET_Z, 5, 0.9);
}
