import type * as THREE from "three";
import { PI, TAU, lerp, rnd, vary } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { box, cyl, lathe, sph } from "../core/geometry/primitives.js";
import { addCircW, addColW } from "../core/physics.js";
import { terrainH } from "../core/terrain/height_cache.js";
import { MET, WOOD } from "../props/context.js";
import { NO_GRASS } from "../world/scene.js";
import { OUT } from "../core/geometry/batches.js";
import type { RegionPoint } from "../reg_a/vegetation-types.js";
import type { RegionKFireOpts } from "../core/kfires.js";
import { kfire } from "../core/kfires.js";
import { MAPDOTS } from "../ui/shared.js";

// ---- small set pieces -------------------------------------------------------------------------------
interface RegionStoneWallOpts {
  c?: THREE.ColorRepresentation;
}
export function stoneWall(
  pts: RegionPoint[],
  h = 0.85,
  o: RegionStoneWallOpts = {},
) {
  // dry-stone wall following the ground (world coords)
  B.reset();
  B.to(OUT);
  B.occ = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i],
      [x1, z1] = pts[i + 1],
      L = Math.hypot(x1 - x0, z1 - z0),
      a = Math.atan2(-(z1 - z0), x1 - x0);
    const n = Math.max(1, Math.round(L / 0.55));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n,
        x = lerp(x0, x1, t),
        z = lerp(z0, z1, t),
        y = terrainH(x, z);
      for (let r = 0; r < 3; r++) {
        const ww = rnd(0.42, 0.66),
          hh = (h / 3) * rnd(0.85, 1.1);
        box(
          x + rnd(-0.06, 0.06),
          y - 0.08 + (r * h) / 3,
          z + rnd(-0.06, 0.06),
          ww,
          hh,
          rnd(0.42, 0.55),
          vary(o.c ?? 0x9a948a, 0.12),
          PAT.STONE,
          { ry: a + rnd(-0.12, 0.12) },
        );
      }
    }
    const cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2,
      yc = terrainH(cx, cz);
    addColW(
      cx,
      cz,
      L / 2,
      0.3,
      (x1 - x0) / L,
      (z1 - z0) / L,
      yc - 1,
      yc + h + 0.2,
    );
  }
}
export function stook(x: number, z: number, s = 1) {
  // sheaves leaning together in the stubble
  const y = terrainH(x, z),
    a0 = rnd(0, TAU);
  for (let i = 0; i < 6; i++) {
    const a = a0 + (i / 6) * TAU;
    B.push(
      x + Math.cos(a) * 0.22 * s,
      y - 0.05,
      z + Math.sin(a) * 0.22 * s,
      -a + PI / 2,
      0,
      0.32,
    );
    cyl(
      0,
      0,
      0,
      0.13 * s,
      0.09 * s,
      0.95 * s,
      6,
      vary(0xd8b860, 0.08),
      PAT.STRAW,
    );
    cyl(
      0,
      0.95 * s,
      0,
      0.04 * s,
      0.14 * s,
      0.32 * s,
      6,
      vary(0xe2c470, 0.08),
      PAT.STRAW,
    );
    B.pop();
  }
  cyl(x, y + 0.85 * s, z, 0.05, 0.3 * s, 0.35 * s, 7, 0xc8a850, PAT.STRAW);
  addCircW(x, z, 0.45 * s, y - 0.5, y + 1.2);
}
interface RegionStandingStoneOpts {
  ry?: number;
  w?: number;
  c?: THREE.ColorRepresentation;
  rune?: THREE.ColorRepresentation;
  runePat?: number;
  runeEm?: number;
}
export function standingStone(
  x: number,
  z: number,
  h = 2.2,
  o: RegionStandingStoneOpts = {},
) {
  const y = terrainH(x, z);
  B.push(
    x,
    y - 0.25,
    z,
    o.ry ?? rnd(0, TAU),
    rnd(-0.06, 0.06),
    rnd(-0.08, 0.08),
  );
  sph(0, h * 0.5, 0, 0.55, vary(o.c ?? 0x8e8c84, 0.08), PAT.ROCK, {
    det: 1,
    jit: 0.18,
    sx: o.w ?? 0.85,
    sy: h * 0.95,
    sz: 0.55,
    occ: 1,
  });
  if (o.rune)
    for (const sd of [-1, 1])
      box(0, h * 0.62, sd * 0.31, 0.3, 0.38, 0.02, o.rune, o.runePat ?? 0, {
        em: o.runeEm ?? -1.6,
        occ: 0,
      });
  B.pop();
  addCircW(x, z, 0.55 * (o.w ?? 0.85), y - 0.5, y + h);
}
interface RegionBrazierOpts extends RegionKFireOpts {
  id: string;
  kind?: string;
  y?: number;
  h?: number;
}
export function brazier(x: number, z: number, o: RegionBrazierOpts) {
  // iron fire basket on a stone foot; its fire is a kindle-able KFIRE
  const y = o.y ?? terrainH(x, z),
    h = o.h ?? 1.05;
  B.push(x, y, z, 0);
  cyl(0, 0, 0, 0.32, 0.38, 0.22, 8, 0x77746c, PAT.STONE);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    box(
      Math.cos(a) * 0.18,
      0.22,
      Math.sin(a) * 0.18,
      0.05,
      h - 0.3,
      0.05,
      MET.iron,
      PAT.METAL,
      { rz: Math.cos(a) * 0.12, rx: -Math.sin(a) * 0.12 },
    );
  }
  lathe(
    0,
    h - 0.12,
    0,
    [
      [0.001, 0],
      [0.16, 0.0],
      [0.34, 0.2],
      [0.36, 0.26],
      [0.001, 0.08],
    ],
    10,
    MET.iron,
    PAT.METAL,
  );
  B.pop();
  addCircW(x, z, 0.36, y - 0.3, y + h);
  return kfire(o.id, o.kind ?? "hearth", x, y + h + 0.05, z, {
    s: o.s ?? 0.75,
    lit: o.lit,
    color: o.color,
    label: o.label,
    b: o.b ?? null,
  });
}
export function wayfirePillar(id: string, x: number, z: number, label: string) {
  const y = terrainH(x, z);
  B.reset();
  B.to(OUT);
  B.occ = 1;
  B.push(x, y, z, rnd(0, 1));
  cyl(0, -0.3, 0, 0.62, 0.72, 0.5, 8, 0x8a857c, PAT.STONE);
  cyl(0, 0.2, 0, 0.3, 0.38, 1.5, 8, 0x9a948a, PAT.STONE);
  for (let i = 0; i < 4; i++)
    box(
      Math.cos((i * PI) / 2) * 0.33,
      0.7,
      Math.sin((i * PI) / 2) * 0.33,
      0.06,
      0.6,
      0.06,
      0x6a665e,
      PAT.STONE,
      { ry: (i * PI) / 2 },
    );
  lathe(
    0,
    1.7,
    0,
    [
      [0.001, 0],
      [0.3, 0.02],
      [0.46, 0.22],
      [0.42, 0.26],
      [0.001, 0.12],
    ],
    10,
    0x6a665e,
    PAT.STONE,
  );
  box(0, 0.9, 0.36, 0.3, 0.3, 0.04, 0xd8b060, 0, { em: -1.2, occ: 0 }); // the sun-and-flame mark
  B.pop();
  addCircW(x, z, 0.5, y - 0.5, y + 2);
  NO_GRASS.push({ x, z, r: 1.4 });
  MAPDOTS.push({ x, z, r: 1.6, c: "#ffcf7a" });
  return kfire(id, "wayfire", x, y + 1.95, z, { s: 0.8, label, wayfire: true });
}
export function beaconHill(id: string, x: number, z: number, label: string) {
  const y = terrainH(x, z);
  B.reset();
  B.to(OUT);
  B.occ = 1;
  B.push(x, y, z, rnd(0, TAU));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    sph(
      Math.cos(a) * 2.2,
      0.05,
      Math.sin(a) * 2.2,
      rnd(0.25, 0.4),
      vary(0x8a857c, 0.1),
      PAT.STONE,
      { det: 0, jit: 0.25, sy: 0.6 },
    );
  }
  cyl(0, -0.2, 0, 0.9, 1.05, 0.7, 8, 0x8a857c, PAT.STONE);
  cyl(0, 0.5, 0, 0.12, 0.16, 2.2, 6, WOOD.dark, PAT.BARK);
  lathe(
    0,
    2.5,
    0,
    [
      [0.001, 0],
      [0.25, 0.0],
      [0.6, 0.4],
      [0.64, 0.5],
      [0.001, 0.2],
    ],
    10,
    MET.iron,
    PAT.METAL,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    box(
      Math.cos(a) * 0.5,
      2.6,
      Math.sin(a) * 0.5,
      0.04,
      0.5,
      0.04,
      MET.iron,
      PAT.METAL,
      { ry: -a, rz: 0.4 },
    );
  }
  B.pop();
  addCircW(x, z, 1.0, y - 0.5, y + 2.5);
  NO_GRASS.push({ x, z, r: 2.5 });
  MAPDOTS.push({ x, z, r: 2, c: "#e8c27a" });
  return kfire(id, "beacon", x, y + 2.95, z, { s: 1.6, label, beacon: true });
}
