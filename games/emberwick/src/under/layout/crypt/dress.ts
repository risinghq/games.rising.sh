// ---- furnishing the crypt, in the order the random numbers are drawn ----
import { PI } from "../../../core/shared.js";
import { PAT } from "../../../core/materials/pattern_ids_uniforms.js";
import { B } from "../../../core/geometry/builder.js";
import { box } from "../../../core/geometry/primitives.js";
import { SITES } from "../../../reg_b/region-types-paths.js";
import { UGP, ugBatch } from "../../state.js";
import { ugIn } from "../../props/scope.js";
import { STONE_PALE } from "./layout.js";
import { ghostSconce } from "./sconce.js";
import { furnishNiche } from "./niche.js";
import { furnishPillars } from "./pillars.js";
import { buildTomb, hangNamePlaques, lightTomb } from "./tomb.js";
import { addFalseWall } from "./false-wall.js";

const CRYPT_LINTEL_X = 1.25;
const CRYPT_LINTEL_RISE = 2.35;
const CRYPT_SCONCE_HEIGHT = 1.7;
const CRYPT_SCONCE_OFFSET_Z = 1.12;
const CRYPT_SCONCE_X = [3.9, 6.4];

export function dressCrypt() {
  const door = SITES.barrowDoor;
  if (!door || !UGP.crypt) return;
  const { yL: floorY } = UGP.crypt;
  const dx = door.x,
    dz = door.z;
  const chamber = UGP.cryptC;
  ugIn("crypt", () => {
    B.reset();
    B.to(ugBatch("crypt"));
    B.occ = 0;
    // lintel stones over the inner end of the doorway
    box(
      dx - CRYPT_LINTEL_X,
      door.y + CRYPT_LINTEL_RISE,
      dz,
      0.6,
      0.5,
      3.0,
      STONE_PALE,
      PAT.STONE,
    );
    ghostSconce(
      "crypt0",
      dx - CRYPT_SCONCE_X[0],
      floorY + CRYPT_SCONCE_HEIGHT,
      dz - CRYPT_SCONCE_OFFSET_Z,
      0,
    );
    ghostSconce(
      "crypt1",
      dx - CRYPT_SCONCE_X[1],
      floorY + CRYPT_SCONCE_HEIGHT,
      dz + CRYPT_SCONCE_OFFSET_Z,
      PI,
    );
    B.push(0, floorY, 0, 0); // everything below is relative to the crypt floor
    for (const side of [-1, 1]) furnishNiche(dx, dz, side);
    furnishPillars(chamber);
    hangNamePlaques(chamber);
    buildTomb(chamber);
    B.pop();
    lightTomb(chamber, floorY, dx, dz);
  });
  addFalseWall(dx, dz, floorY);
}
