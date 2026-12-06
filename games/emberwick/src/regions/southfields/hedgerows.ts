// ---- Southfields: hedgerows along the south road -------------------------------------------------------
import { PI, R, pick, rnd } from "../../core/shared.js";
import { plant } from "../../vegetation/instancing.js";
import { SOUTH_ROAD, polyAt } from "../region-types-paths.js";

const HEDGE_Z_RANGE = { start: 46, end: 132, step: 2.6 };
const HEDGE_GAP_CHANCE = 0.12;
const HEDGE_TREE_CHANCE = 0.08;

// The hedge is broken where the farm lanes and the crossroads meet the road.
function hedgeBroken(z: number, side: number): boolean {
  const lane =
    (z > 88 && z < 98 && side > 0) || (z > 100 && z < 110 && side < 0);
  const crossroads = z > 126 && z < 140;
  return lane || crossroads;
}

export function buildHedgerows() {
  for (
    let z = HEDGE_Z_RANGE.start;
    z < HEDGE_Z_RANGE.end;
    z += HEDGE_Z_RANGE.step
  ) {
    const roadX = polyAt(SOUTH_ROAD, z);
    for (const side of [-1, 1]) {
      const x = roadX + side * rnd(4.0, 4.8);
      if (hedgeBroken(z, side)) continue;
      if (R() < HEDGE_GAP_CHANCE) continue;
      if (R() < HEDGE_TREE_CHANCE) {
        plant(pick(["oak", "maple"]), x + side * 1.2, z, rnd(0.9, 1.2));
      } else {
        plant("hedge", x, z, rnd(0.8, 1.1), { ry: rnd(-0.3, 0.3) + PI / 2 });
      }
    }
  }
}
