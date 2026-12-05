import { PI, col } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern_ids_uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box } from "../../core/geometry/primitives.js";
import { SPARKLES, WOOD, candle } from "../../props/context.js";
import { armchair, bookshelf, chair, table } from "../../props/furniture.js";
import { bottle } from "../../props/tableware.js";
import { rug } from "../../props/interior_fixtures.js";
import { lanternHang } from "../../props/lights_plants.js";
import { globe } from "../../props/specialty_fixtures.js";
import type { Building } from "../../core/geometry/building_state.js";
import { TOWER_FLOOR, towerWallPos } from "./dimensions.js";

export function furnishLibrary(b: Building) {
  for (const k of [0, 3, 4, 5]) {
    const [x, z, a] = towerWallPos(k, 0.2);
    bookshelf(x, z, a, { w: 1.9, h: 2.4, n: 6 });
  }
  const [x, z, a] = towerWallPos(6, 0.2);
  bookshelf(x, z, a, { w: 1.5, h: 2.0, n: 5 });
  addReadingDesk();
  globe(0.95, 1.2);
  armchair(-0.6, 1.4, PI * 0.85, 0x5a2a6a);
  rug(0, -0.1, 0, 2.6, 2.2, 0x2a3a5a);
  lanternHang(0, 2.9, 0.2, { night: 0, int: 4, range: 7, chain: 0.4 });
  SPARKLES.push({
    p: B.wp(0, 1.6, -1.2),
    r: 0.8,
    c: col(0xffe8a0),
    rate: 1.5,
    b,
    f: TOWER_FLOOR.library,
  });
}

// A desk with an open book, a candle and a bottle.
function addReadingDesk() {
  table(0.0, -1.2, 0, 1.4, 0.8, { c: WOOD.dark });
  chair(0.0, -0.55, PI, { cushion: 0x5a2a6a });
  box(-0.1, 0.79, -1.25, 0.6, 0.04, 0.42, 0xefe4c8, PAT.NOISE, { ry: 0.1 });
  box(-0.1, 0.82, -1.25, 0.03, 0.03, 0.42, 0x6a3a2a, 0, { ry: 0.1 });
  candle(0.5, 0.79, -1.4, { light: true, int: 2 });
  bottle(-0.55, 0.79, -1.4, 0x2a2a5a, 0.8);
}
