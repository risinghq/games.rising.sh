// ---- the founders' barrow: a stair down under the mound, two niches of bones, Ada's chamber ----
import { PI } from "../../../core/shared.js";
import { addCarve } from "../../../core/terrain/carves.js";
import { RegionPoint } from "../../../reg_a/vegetation-types.js";
import { SITES } from "../../../reg_b/region-types-paths.js";
import { UGP, UGR, UGS } from "../../state.js";
import { ugCorridor, ugRect, ugRegion, ugSeg } from "../../regions/shapes.js";
import { G } from "../../../state.js";

const CRYPT_DOOR_DROP = 0.05;
const CRYPT_STAIR_DROP = 1.3;
const CRYPT_SEALED_MARGIN = 0.35;

const CRYPT_DOORWAY_HALF_LENGTH = 1.2;
const CRYPT_DOORWAY_WIDTH = 2.4;
const CRYPT_DOORWAY_HEIGHT = 2.9;
const CRYPT_DOORWAY_WALL = 0.5;
const CRYPT_PASSAGE_STAIR_END = 3.4;
const CRYPT_PASSAGE_END = 7.7;
const CRYPT_PASSAGE_WIDTH = 2.3;
const CRYPT_PASSAGE_HEIGHT = 2.7;

export const CRYPT_NICHE_X = 5.0;
const CRYPT_NICHE_Z = 2.25;
const CRYPT_NICHE_WIDTH = 1.7;
const CRYPT_NICHE_DEPTH = 2.3;
const CRYPT_NICHE_HEIGHT = 2.4;
const CRYPT_NICHE_LIFT = 0.008;

const CRYPT_CHAMBER_X = 10.9;
const CRYPT_CHAMBER_RADIUS = 3.6;
const CRYPT_CHAMBER_SIDES = 8;
const CRYPT_CHAMBER_HEIGHT = 3.1;
const CRYPT_CHAMBER_LIFT = 0.012;

export const STONE_PALE = 0x8a887e;

// Regions only; dressCrypt furnishes them later.
export function cryptRegions() {
  const door = SITES.barrowDoor;
  if (!door) return;
  const entryY = door.y - CRYPT_DOOR_DROP;
  const floorY = entryY - CRYPT_STAIR_DROP;
  const dx = door.x,
    dz = door.z;
  UGP.crypt = { y0: entryY, yL: floorY, dx, dz };
  const crypt = { style: UGS.crypt, zone: "crypt" };

  // the doorway between the standing stones, still open to the sky
  ugSeg(
    [dx + CRYPT_DOORWAY_HALF_LENGTH, dz],
    [dx - CRYPT_DOORWAY_HALF_LENGTH, dz],
    CRYPT_DOORWAY_WIDTH,
    entryY,
    entryY,
    {
      h: CRYPT_DOORWAY_HEIGHT,
      style: UGS.crypt,
      zone: null,
      batch: "crypt",
      openAt: [[dx + CRYPT_DOORWAY_HALF_LENGTH, dz]],
      T: CRYPT_DOORWAY_WALL,
      lift: -0.004,
    },
  );
  // the passage: a short stair down, then level under the mound
  ugCorridor(
    [
      [dx - CRYPT_DOORWAY_HALF_LENGTH, dz],
      [dx - CRYPT_PASSAGE_STAIR_END, dz],
      [dx - CRYPT_PASSAGE_END, dz],
    ],
    [entryY, floorY, floorY],
    CRYPT_PASSAGE_WIDTH,
    { h: CRYPT_PASSAGE_HEIGHT, ...crypt, stairs: [0] },
  );
  for (const side of [-1, 1]) {
    ugRect(
      dx - CRYPT_NICHE_X,
      dz + side * CRYPT_NICHE_Z,
      CRYPT_NICHE_WIDTH,
      CRYPT_NICHE_DEPTH,
      {
        y: floorY,
        h: CRYPT_NICHE_HEIGHT,
        ...crypt,
        lift: CRYPT_NICHE_LIFT,
      },
    );
  }
  // the founders' chamber
  const cx = dx - CRYPT_CHAMBER_X;
  const corners: RegionPoint[] = [];
  for (let k = 0; k < CRYPT_CHAMBER_SIDES; k++) {
    const a = PI / CRYPT_CHAMBER_SIDES + (k * PI) / (CRYPT_CHAMBER_SIDES / 2);
    corners.push([
      cx + Math.cos(a) * CRYPT_CHAMBER_RADIUS,
      dz + Math.sin(a) * CRYPT_CHAMBER_RADIUS,
    ]);
  }
  ugRegion({
    pts: corners,
    y: floorY,
    h: CRYPT_CHAMBER_HEIGHT,
    ...crypt,
    lift: CRYPT_CHAMBER_LIFT,
  });
  UGP.cryptC = { x: cx, z: dz, y: floorY };
  // sealed until the stones open the door, and never a hole in the mound for anyone walking on top of it
  for (const r of UGR) {
    if (r.zone === "crypt" || r.batch === "crypt")
      addCarve(r.pts, {
        maxY: entryY + CRYPT_SEALED_MARGIN,
        when: () => !!G.flags.slabOpen,
      });
  }
}
