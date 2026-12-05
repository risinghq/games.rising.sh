import { PI, TAU, rnd } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern_ids_uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box } from "../../core/geometry/primitives.js";
import { addColW } from "../../core/physics.js";
import { REG } from "../../core/terrain/layout.js";
import { terrainH } from "../../core/terrain/height_cache.js";
import { NO_GRASS } from "../../world/scene.js";
import { OUT } from "../../core/geometry/batches.js";
import { SITES } from "../../reg_b/region-types-paths.js";
import { brazier, standingStone } from "../../reg_b/region-setpieces.js";
import { FAR_KEEP } from "../../reg_b/southfields/far_placement.js";

const DOWNS_CIRCLE_STONE_COUNT = 7;
const KINDLING_STONE_RING_RADIUS = 8.2;
const KINDLING_BRAZIER_RING_RADIUS = 6.6;
const SUN_STONE_INDEX = 2;
const KINDLING_STONE_COLOR = 0x9a988e;
const ALTAR_PIER_COLOR = 0x8a887e;

// Seven stones, a brazier at each foot, an altar in the middle.
export function buildKindlingCircle() {
  const C = REG.circle,
    cy = terrainH(C.x, C.z);
  SITES.circle = { x: C.x, z: C.z, y: cy, stones: [] };
  for (let k = 0; k < DOWNS_CIRCLE_STONE_COUNT; k++) {
    const a = -PI / 2 + (k / DOWNS_CIRCLE_STONE_COUNT) * TAU;
    const sx = C.x + Math.cos(a) * KINDLING_STONE_RING_RADIUS,
      sz = C.z + Math.sin(a) * KINDLING_STONE_RING_RADIUS;
    B.reset();
    B.to(OUT);
    B.occ = 1;
    // The sun-stone's mark shows only to candle-light.
    const sunMark =
      k === SUN_STONE_INDEX
        ? { rune: 0xffd070, runePat: 100, runeEm: 1.2 }
        : {};
    standingStone(sx, sz, rnd(2.3, 2.9), {
      ry: -a + PI / 2,
      w: 1.0,
      c: KINDLING_STONE_COLOR,
      ...sunMark,
    });
    const bx = C.x + Math.cos(a) * KINDLING_BRAZIER_RING_RADIUS,
      bz = C.z + Math.sin(a) * KINDLING_BRAZIER_RING_RADIUS;
    B.reset();
    B.to(OUT);
    const brazierFire = brazier(bx, bz, {
      id: "stone" + k,
      kind: "ghost",
      label: "a stone brazier",
      h: 0.8,
      s: 0.6,
    });
    SITES.circle.stones.push({ k, a, x: sx, z: sz, fire: brazierFire });
  }
  buildCircleAltar(C, cy);
  NO_GRASS.push({ x: C.x, z: C.z, r: 3 });
  FAR_KEEP.push({ x: C.x, z: C.z, r: 11 });
}

function buildCircleAltar(C: { x: number; z: number }, cy: number) {
  B.reset();
  B.to(OUT);
  B.occ = 1;
  B.push(C.x, cy, C.z, 0.3);
  for (const side of [-1, 1])
    box(side * 0.75, -0.2, 0, 0.42, 1.1, 0.8, ALTAR_PIER_COLOR, PAT.STONE);
  box(0, 0.85, 0, 2.3, 0.3, 1.25, KINDLING_STONE_COLOR, PAT.STONE);
  box(0, 1.15, 0, 0.9, 0.012, 0.6, 0xd8c890, 0, { em: -0.5, occ: 0 }); // something carved in the capstone
  B.pop();
  addColW(
    C.x,
    C.z,
    1.2,
    0.65,
    Math.cos(-0.3),
    Math.sin(-0.3),
    cy - 0.5,
    cy + 1.2,
  );
  SITES.altar = { x: C.x, z: C.z, y: cy + 1.15 };
}
