// ---- Southfields: oaks in the field corners, gorse on the southern slopes ------------------------------
import { R, fbm2, rnd } from "../../core/shared.js";
import { WORLD, longFieldK } from "../../core/terrain/layout.js";
import { wFen } from "../../core/terrain/natural_height.js";
import { inWorld } from "../../core/terrain/height_cache.js";
import { plant } from "../../reg_a/instancing.js";
import { SOUTH_ROAD, polyAt } from "../region-types-paths.js";
import { farOk } from "./far_placement.js";

const COUNTRY_ATTEMPTS = 1800;
const COUNTRY_X_RANGE = { min: -80, max: 120 };
const COUNTRY_Z_RANGE = { min: 48, max: 172 };
const COUNTRY_MIN_TREE_GAP = 2.5;
const COUNTRY_ROAD_CLEARANCE = 7;
const COUNTRY_FEN_LIMIT = 0.3;
const COUNTRY_WOODLAND_NOISE = 0.52;
const COUNTRY_WOODLAND_SKIP_CHANCE = 0.85;
const COUNTRY_FAR_RADIUS = 140;
const COUNTRY_DENSE_NOISE = 0.66;
const FARMYARD_BOX = { x0: 18, x1: 52, z0: 86, z1: 120 };
const ORCHARD_BOX = { x0: 54, x1: 92, z0: 42, z1: 82 };

function insideBox(
  x: number,
  z: number,
  area: { x0: number; x1: number; z0: number; z1: number },
) {
  return x > area.x0 && x < area.x1 && z > area.z0 && z < area.z1;
}

// A spot where country trees may not stand: the Long Field, the fen, the road and the two farms.
function countryBlocked(x: number, z: number): boolean {
  if (longFieldK(x, z) > 0 || wFen(x, z) > 0.3) return true;
  if (Math.abs(x - polyAt(SOUTH_ROAD, z)) < COUNTRY_ROAD_CLEARANCE) return true;
  return insideBox(x, z, FARMYARD_BOX) || insideBox(x, z, ORCHARD_BOX);
}

function plantCountryAt(x: number, z: number, noise: number) {
  const roll = R();
  const distanceFromCentre = Math.hypot(x - WORLD.cx, z - WORLD.cz);
  if (distanceFromCentre > COUNTRY_FAR_RADIUS || noise > COUNTRY_DENSE_NOISE) {
    plant(
      roll < 0.5 ? "oak" : roll < 0.75 ? "maple" : "pine",
      x,
      z,
      rnd(0.9, 1.35),
    );
  } else if (roll < 0.35) {
    plant("gorse", x, z, rnd(0.8, 1.2), { col: false });
  } else if (roll < 0.6) {
    plant("bush", x, z, rnd(0.8, 1.2), { col: false });
  } else {
    plant(roll < 0.8 ? "oak" : "birch", x, z, rnd(0.9, 1.25));
  }
}

export function scatterCountry() {
  for (let i = 0; i < COUNTRY_ATTEMPTS; i++) {
    const x = rnd(COUNTRY_X_RANGE.min, COUNTRY_X_RANGE.max);
    const z = rnd(COUNTRY_Z_RANGE.min, COUNTRY_Z_RANGE.max);
    if (!inWorld(x, z) || !farOk(x, z, COUNTRY_MIN_TREE_GAP)) continue;
    if (countryBlocked(x, z)) continue;
    const noise = fbm2(x * 0.03 + 3, z * 0.03 - 8);
    if (noise < COUNTRY_WOODLAND_NOISE && R() < COUNTRY_WOODLAND_SKIP_CHANCE)
      continue;
    plantCountryAt(x, z, noise);
  }
}
