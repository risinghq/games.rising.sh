import { R, TAU, lerp, rnd } from "../../core/shared.js";
import { B } from "../../core/geometry/builder.js";
import { cyl, sph } from "../../core/geometry/primitives.js";
import { WATER_Y } from "../../core/physics.js";
import { POND, RIVER } from "../../core/terrain/layout.js";
import { VEG } from "../../registry/scene.js";
import { reeds } from "../../world/trees-and-props.js";

const POND_LILY_COUNT = 10;
const POND_LILY_PAD_COLOR = 0x4a7a3a;
const POND_LILY_FLOWER_COLOR = 0xf0d8e8;
const POND_LILY_FLOWER_CHANCE = 0.4;
const POND_REED_COUNT = 14;
const POND_REED_INSET = 0.6;
const RIVER_REED_COUNT = 26;
const RIVER_REED_SPREAD_Z = 80;
const RIVER_REED_BANK_OFFSET = [3.2, 4.2] as const;
// Reeds skip the water under the bridge and the dock.
const RIVER_REED_BRIDGE_Z = 6.6;
const RIVER_REED_BRIDGE_CLEARANCE = 5;
const RIVER_REED_DOCK_Z = 28;
const RIVER_REED_DOCK_CLEARANCE = 3;

function riverCentreX(z: number): number {
  let x = 0;
  for (let k = 0; k < RIVER.length - 1; k++) {
    const [x0, z0] = RIVER[k]!,
      [x1, z1] = RIVER[k + 1]!;
    if (z >= z0 && z <= z1) x = lerp(x0, x1, (z - z0) / (z1 - z0));
  }
  return x;
}

function scatterPondLilies() {
  for (let i = 0; i < POND_LILY_COUNT; i++) {
    const a = rnd(0, TAU),
      r = rnd(1.5, POND.r - 2);
    const x = POND.x + Math.cos(a) * r,
      z = POND.z + Math.sin(a) * r;
    cyl(x, WATER_Y + 0.02, z, 0.38, 0.38, 0.02, 9, POND_LILY_PAD_COLOR, 0, {
      occ: 0,
    });
    if (R() < POND_LILY_FLOWER_CHANCE)
      sph(x + 0.1, WATER_Y + 0.08, z, 0.07, POND_LILY_FLOWER_COLOR, 0, {
        det: 0,
        occ: 0,
      });
  }
}

function scatterPondReeds() {
  const reedRadius = POND.r - POND_REED_INSET;
  for (let i = 0; i < POND_REED_COUNT; i++) {
    const a = rnd(0, TAU);
    reeds(
      POND.x + Math.cos(a) * reedRadius,
      POND.z + Math.sin(a) * reedRadius,
      5,
    );
  }
}

function scatterRiverReeds() {
  for (let i = 0; i < RIVER_REED_COUNT; i++) {
    const z = rnd(-RIVER_REED_SPREAD_Z, RIVER_REED_SPREAD_Z),
      x = riverCentreX(z);
    const side = R() < 0.5 ? -1 : 1;
    if (
      Math.abs(z - RIVER_REED_BRIDGE_Z) < RIVER_REED_BRIDGE_CLEARANCE ||
      Math.abs(z - RIVER_REED_DOCK_Z) < RIVER_REED_DOCK_CLEARANCE
    )
      continue;
    reeds(x + side * rnd(...RIVER_REED_BANK_OFFSET), z, 6);
  }
}

export function scatterWaterPlants() {
  B.reset();
  B.to(VEG);
  scatterPondLilies();
  scatterPondReeds();
  scatterRiverReeds();
}
