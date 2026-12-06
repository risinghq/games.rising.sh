import { TAU, rnd } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box, cyl, sph } from "../../core/geometry/primitives.js";
import { colBox } from "../../core/physics.js";
import { gy, light } from "../../props/context.js";
import type { Building } from "../../core/geometry/building-state.js";

const TOWER_STONE_COUNT = 9;
const TOWER_MUSHROOM_COUNT = 12;

// A ring of rune stones around the tower (the first slot is left open for the path) and
// glowing mushrooms scattered close to the wall, under a blue light.
export function dressTowerGrounds(_b: Building) {
  for (let i = 0; i < TOWER_STONE_COUNT; i++) addRuneStone(i);
  for (let i = 0; i < TOWER_MUSHROOM_COUNT; i++) addGlowMushroom();
  light(0, 0.6 + gy(0, 6.2), 6.2, {
    color: 0x7ad8ff,
    int: 2.5,
    range: 6,
    night: 1,
    glow: 0.4,
    b: null,
  });
}

function addRuneStone(i: number) {
  const a = (i * TAU) / TOWER_STONE_COUNT;
  const r = 7.2;
  const sx = Math.sin(a) * r;
  const sz = 1.5 + Math.cos(a) * r * 0.8;
  B.push(sx, gy(sx, sz), sz, 0);
  if (i !== 0) {
    box(0, 0, 0, 0.5, 1.0 + (i % 3) * 0.3, 0.4, 0x7a7f88, PAT.STONE, { ry: a });
    box(0, 0.5, 0.21, 0.2, 0.3, 0.01, 0x8ab0ff, 0, { em: -2.2, occ: 0, ry: a });
    colBox(0, 0, 0.5, 0.4, 0, 1.2, a);
  }
  B.pop();
}

function addGlowMushroom() {
  const a = rnd(0, TAU);
  const r = rnd(5.5, 6.8);
  const mx = Math.sin(a) * r;
  const mz = Math.cos(a) * r;
  B.push(mx, gy(mx, mz), mz, 0);
  cyl(0, 0, 0, 0.03, 0.04, 0.2, 5, 0xe8e0d0);
  cyl(0, 0.18, 0, 0.0, 0.14, 0.1, 7, 0x7ad8ff, 0, { em: -2.5, occ: 0, sy: -1 });
  sph(0, 0.2, 0, 0.12, 0x7ad8ff, 0, { det: 0, sy: 0.5, em: -2.5, occ: 0 });
  B.pop();
}
