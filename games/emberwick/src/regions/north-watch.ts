import { PI } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { B } from "../core/geometry/builder.js";
import { box, cyl, gable } from "../core/geometry/primitives.js";
import { addCircW, colCirc } from "../core/physics.js";
import { terrainH } from "../core/terrain/height-cache.js";
import { WOOD } from "../props/context.js";
import { NO_GRASS } from "../registry/scene.js";
import { OUT } from "../core/geometry/batches.js";
import { SITES } from "./region-types-paths.js";
import { brazier } from "./region-setpieces.js";

// ---- the north watch --------------------------------------------------------------------------------------
export function buildNorthWatch() {
  const { x, z } = SITES.watch,
    y = terrainH(x, z);
  B.reset();
  B.to(OUT);
  B.occ = 1;
  B.push(x, y, z, -0.4);
  for (const [sx, sz] of [
    [-1.3, -1.3],
    [1.3, -1.3],
    [-1.3, 1.3],
    [1.3, 1.3],
  ] as const) {
    cyl(sx, -0.3, sz, 0.13, 0.16, 3.3, 6, WOOD.dark, PAT.BARK);
    colCirc(sx, sz, 0.18, -0.5, 3);
  }
  box(0, 2.3, 0, 3.0, 0.14, 3.0, WOOD.mid, PAT.PLANK);
  for (const [sx, sz, a] of [
    [0, -1.45, 0],
    [0, 1.45, 0],
    [-1.45, 0, PI / 2],
    [1.45, 0, PI / 2],
  ] as const)
    box(sx, 3.15, sz, 3.0, 0.08, 0.08, WOOD.dark, PAT.PLANK, { ry: a });
  gable(0, 3.6, 0, 3.4, 1.2, 3.4, 0x6a4a33, PAT.THATCH, { ry: 0 });
  for (let i = 0; i < 9; i++)
    box(1.7, 0.2 + i * 0.25, 0.4, 0.5, 0.05, 0.08, WOOD.mid, 0); // ladder rungs
  for (const s of [-1, 1])
    box(1.7, -0.1, 0.4 + s * 0.24, 0.07, 2.5, 0.07, WOOD.dark);
  B.pop();
  // a palisade of sharpened stakes across the cave road's flank
  for (let i = 0; i < 9; i++) {
    const a = -0.4 + i * 0.09,
      px = x - 5 + i * 1.1,
      pz = z + 2.5 + Math.sin(i) * 0.4,
      py = terrainH(px, pz);
    B.push(px, py - 0.2, pz, 0, 0.25, 0);
    cyl(0, 0, 0, 0.0, 0.12, 1.8, 5, WOOD.mid, PAT.BARK);
    B.pop();
    void a;
    addCircW(px, pz, 0.14, py - 0.5, py + 1.6);
  }
  brazier(x + 2.6, z + 1.2, {
    id: "watch",
    kind: "hearth",
    label: "the watch brazier",
    h: 1.2,
    s: 0.85,
  });
  NO_GRASS.push({ x, z, r: 2.4 });
}
