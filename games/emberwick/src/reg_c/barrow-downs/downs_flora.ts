import { R, rnd } from "../../core/shared.js";
import { B } from "../../core/geometry/builder.js";
import { wDowns } from "../../core/terrain/natural_height.js";
import { inWorld } from "../../core/terrain/height_cache.js";
import { OUT } from "../../core/geometry/batches.js";
import { plant } from "../../reg_a/instancing.js";
import { standingStone } from "../../reg_b/region-setpieces.js";
import { farOk } from "../../reg_b/southfields/far_placement.js";

const DOWNS_FLORA_ATTEMPTS = 2400;
const DOWNS_FLORA_MIN_WEIGHT = 0.3;

// Cumulative roll thresholds for one scatter attempt.
const DOWNS_HAWTHORN_BELOW = 0.022;
const DOWNS_OAK_BELOW = 0.03;
const DOWNS_GORSE_BELOW = 0.05;
const DOWNS_ROCK_BELOW = 0.058;
const DOWNS_STANDING_STONE_BELOW = 0.0605;

// Hawthorns bent by the wind, old stones on the skyline, gorse in the hollows.
export function scatterDownsFlora() {
  for (let i = 0; i < DOWNS_FLORA_ATTEMPTS; i++) {
    const x = rnd(-170, -62),
      z = rnd(-105, 22),
      weight = wDowns(x, z);
    if (weight < DOWNS_FLORA_MIN_WEIGHT || !inWorld(x, z) || !farOk(x, z, 2))
      continue;
    const roll = R();
    if (roll < DOWNS_HAWTHORN_BELOW)
      plant("hawthorn", x, z, rnd(0.8, 1.25), { ry: rnd(-0.4, 0.4) + 2.4 });
    else if (roll < DOWNS_OAK_BELOW) plant("oak", x, z, rnd(0.9, 1.2));
    else if (roll < DOWNS_GORSE_BELOW)
      plant("gorse", x, z, rnd(0.8, 1.2), { col: false });
    else if (roll < DOWNS_ROCK_BELOW)
      plant("stone", x, z, rnd(0.5, 1.2), { v: 3 });
    else if (roll < DOWNS_STANDING_STONE_BELOW) {
      B.reset();
      B.to(OUT);
      B.occ = 1;
      standingStone(x, z, rnd(1.6, 2.6), { w: rnd(0.6, 0.9) });
    }
  }
}
