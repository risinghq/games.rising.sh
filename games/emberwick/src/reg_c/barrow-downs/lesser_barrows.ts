// The lesser barrows, each sealed with a slab door.
import { PI, TAU, rnd } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern_ids_uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box } from "../../core/geometry/primitives.js";
import { addCircW } from "../../core/physics.js";
import { BARROWS } from "../../core/terrain/natural_height.js";
import { terrainH } from "../../core/terrain/height_cache.js";
import { OUT } from "../../core/geometry/batches.js";
import { FAR_KEEP } from "../../reg_b/southfields/far_placement.js";

export function buildLesserBarrows() {
  B.reset();
  B.to(OUT);
  B.occ = 1;
  for (const [bx, bz, br] of BARROWS.slice(1)) {
    const a = rnd(0, TAU),
      x = bx + Math.cos(a) * br * 0.95,
      z = bz + Math.sin(a) * br * 0.95,
      y = terrainH(x, z);
    B.push(x, y - 0.3, z, -a + PI / 2);
    box(0, 0, 0, 1.3, 1.5, 0.3, 0x8a887e, PAT.STONE);
    for (const side of [-1, 1])
      box(side * 0.85, 0, -0.2, 0.4, 1.8, 0.5, 0x7f7d74, PAT.STONE);
    box(0, 1.5, -0.2, 2.1, 0.35, 0.6, 0x8e8c82, PAT.STONE);
    B.pop();
    addCircW(x, z, 0.9, y - 0.5, y + 1.8);
    FAR_KEEP.push({ x: bx, z: bz, r: br + 1 });
  }
}
