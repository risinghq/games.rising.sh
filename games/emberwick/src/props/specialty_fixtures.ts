import { PI, TAU, col } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import {
  ball,
  box,
  cyl,
  lathe,
  sph,
  torus,
} from "../core/geometry/primitives.js";
import { colBox, colCirc } from "../core/physics.js";
import {
  BUBBLERS,
  CTX,
  GeomPropOptions,
  MET,
  WOOD,
  fire,
  gy,
  light,
} from "./context.js";
import { lanternHang } from "./lights_plants.js";

export function cauldron(x: number, z: number, o: GeomPropOptions = {}) {
  B.push(x, gy(x, z), z, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.3;
    box(
      Math.cos(a) * 0.38,
      0,
      Math.sin(a) * 0.38,
      0.06,
      0.3,
      0.06,
      MET.iron,
      PAT.METAL,
      { rz: Math.cos(a) * 0.2, rx: -Math.sin(a) * 0.2 },
    );
  }
  lathe(
    0,
    0.18,
    0,
    [
      [0.001, 0],
      [0.3, 0.02],
      [0.46, 0.22],
      [0.48, 0.42],
      [0.42, 0.62],
      [0.46, 0.66],
      [0.44, 0.68],
    ],
    14,
    MET.iron,
    PAT.METAL,
    { smooth: true },
  );
  cyl(0, 0.76, 0, 0.42, 0.42, 0.02, 14, o.c ?? 0x3cc85a, 0, {
    em: 0.7,
    occ: 0,
  });
  fire(0, 0, 0, 0.55, {
    int: 4,
    range: 4,
    kf: o.kf,
    label: o.label,
    lit: o.lit,
  });
  BUBBLERS.push({
    p: B.wp(0, 0.8, 0),
    c: col(o.c ?? 0x7aff7a),
    b: CTX.b,
    f: CTX.f,
    r: 0.36,
    ug: CTX.ug,
  });
  light(0, 1.2, 0, {
    color: o.c ?? 0x60ff7a,
    int: 5,
    range: 6,
    glow: 0.9,
    flick: 0.2,
    prio: 2,
  });
  colCirc(0, 0, 0.5, 0, 0.9);
  B.pop();
}
export function anvil(x: number, z: number, ry: number = 0) {
  B.push(x, gy(x, z), z, ry);
  cyl(0, 0, 0, 0.26, 0.3, 0.55, 8, WOOD.dark, PAT.BARK);
  box(0, 0.55, 0, 0.26, 0.14, 0.2, MET.iron, PAT.METAL);
  box(0, 0.69, 0, 0.62, 0.15, 0.26, MET.iron, PAT.METAL);
  cyl(0.38, 0.73, 0, 0, 0.07, 0.25, 6, MET.iron, PAT.METAL, { rz: -PI / 2 });
  colCirc(0, 0, 0.35, 0, 0.85);
  B.pop();
}
export function grindstone(x: number, z: number, ry: number = 0) {
  B.push(x, gy(x, z), z, ry);
  for (const s of [-1, 1])
    box(s * 0.2, 0, 0, 0.08, 0.75, 0.12, WOOD.mid, PAT.PLANK);
  box(0, 0.08, 0, 0.5, 0.06, 0.4, WOOD.mid, PAT.PLANK);
  cyl(-0.12, 0.72, 0, 0.32, 0.32, 0.14, 14, 0x9a948a, PAT.STONE, {
    rz: PI / 2,
  });
  cyl(-0.3, 0.72, 0, 0.03, 0.03, 0.62, 6, MET.iron, 0, { rz: PI / 2 });
  colBox(0, 0, 0.6, 0.6, 0, 1);
  B.pop();
}
export function weaponRack(x: number, z: number, ry: number = 0) {
  const _occ = B.occ;
  B.occ = 1;
  B.push(x, gy(x, z), z, ry);
  box(0, 0, -0.1, 1.6, 0.1, 0.3, WOOD.dark, PAT.PLANK);
  box(0, 1.2, -0.12, 1.6, 0.08, 0.1, WOOD.dark, PAT.PLANK);
  for (const s of [-1, 1]) box(s * 0.76, 0, -0.12, 0.08, 1.6, 0.08, WOOD.dark);
  for (let i = 0; i < 5; i++) {
    const px: number = -0.6 + i * 0.3;
    if (i % 2 === 0) {
      // sword
      box(px, 0.12, -0.05, 0.06, 1.0, 0.02, MET.steel, PAT.METAL);
      box(px, 1.08, -0.05, 0.22, 0.04, 0.05, MET.brass, PAT.METAL);
      box(px, 1.12, -0.05, 0.04, 0.18, 0.04, 0x4a2a1a);
    } else {
      // spear / axe
      box(px, 0.1, -0.05, 0.035, 1.4, 0.035, WOOD.mid);
      cyl(px, 1.5, -0.05, 0, 0.05, 0.22, 4, MET.steel, PAT.METAL);
    }
  }
  colBox(0, -0.05, 1.6, 0.35, 0, 1.6);
  B.pop();
  B.occ = _occ;
}
export function armorStand(x: number, z: number, ry: number = 0) {
  const _occ = B.occ;
  B.occ = 1;
  B.push(x, gy(x, z), z, ry);
  cyl(0, 0, 0, 0.28, 0.32, 0.06, 8, WOOD.dark);
  box(0, 0.06, 0, 0.06, 1.3, 0.06, WOOD.dark);
  lathe(
    0,
    0.75,
    0,
    [
      [0.001, 0],
      [0.26, 0.02],
      [0.3, 0.3],
      [0.24, 0.55],
      [0.12, 0.62],
      [0.001, 0.62],
    ],
    10,
    MET.steel,
    PAT.METAL,
  );
  ball(0, 1.5, 0, 0.17, MET.steel, PAT.METAL, { sy: 1.1 });
  box(0, 1.47, 0.14, 0.04, 0.12, 0.04, MET.steel, PAT.METAL);
  for (const s of [-1, 1]) ball(s * 0.3, 1.32, 0, 0.11, MET.steel, PAT.METAL);
  colCirc(0, 0, 0.32, 0, 1.7);
  B.pop();
  B.occ = _occ;
}
export function telescope(x: number, z: number, ry: number = 0) {
  B.push(x, gy(x, z), z, ry);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    box(
      Math.cos(a) * 0.25,
      0,
      Math.sin(a) * 0.25,
      0.05,
      1.1,
      0.05,
      WOOD.dark,
      0,
      { rz: Math.cos(a) * 0.22, rx: -Math.sin(a) * 0.22 },
    );
  }
  B.push(0, 1.08, 0, 0, -0.55);
  cyl(0, -0.5, 0, 0.09, 0.07, 1.5, 10, MET.brass, PAT.METAL, { smooth: true });
  cyl(0, 0.95, 0, 0.11, 0.11, 0.08, 10, MET.brass, PAT.METAL);
  B.pop();
  colCirc(0, 0, 0.4, 0, 1.6);
  B.pop();
}
export function globe(x: number, z: number) {
  B.push(x, gy(x, z), z, 0);
  cyl(0, 0, 0, 0.18, 0.22, 0.06, 8, WOOD.dark);
  cyl(0, 0.06, 0, 0.03, 0.03, 0.62, 6, WOOD.dark);
  torus(0, 0.92, 0, 0.29, 0.015, 4, 20, MET.brass, PAT.METAL, { ry: 0.4 });
  ball(0, 0.92, 0, 0.26, 0x3f6f9a, PAT.NOISE, { ws: 12, hs: 9 });
  for (let i = 0; i < 4; i++)
    sph(
      Math.cos(i * 1.7) * 0.18,
      0.92 + Math.sin(i * 2.3) * 0.12,
      Math.sin(i * 1.7) * 0.18,
      0.1,
      0x7a9a4a,
      0,
      { det: 0, sz: 0.5 },
    );
  colCirc(0, 0, 0.3, 0, 1.2);
  B.pop();
}
export function pew(x: number, z: number, ry: number, len: number) {
  B.push(x, gy(x, z), z, ry);
  box(0, 0.42, 0, len, 0.06, 0.42, WOOD.mid, PAT.PLANK);
  box(0, 0.48, -0.19, len, 0.55, 0.05, WOOD.mid, PAT.PLANK);
  for (const s of [-1, 1])
    box(s * (len / 2 - 0.03), 0, 0, 0.06, 0.95, 0.46, WOOD.dark, PAT.PLANK);
  colBox(0, 0, len, 0.46, 0, 1);
  B.pop();
}
export function lectern(x: number, z: number, ry: number) {
  B.push(x, gy(x, z), z, ry);
  cyl(0, 0, 0, 0.22, 0.26, 0.06, 8, WOOD.dark);
  box(0, 0.06, 0, 0.12, 1.0, 0.12, WOOD.dark, PAT.PLANK);
  box(0, 1.08, 0, 0.55, 0.06, 0.42, WOOD.mid, PAT.PLANK, { rx: 0.35 });
  box(0, 1.15, 0.02, 0.42, 0.05, 0.3, 0xefe4c8, PAT.NOISE, { rx: 0.35 });
  colCirc(0, 0, 0.3, 0, 1.3);
  B.pop();
}
export function hayBale(x: number, z: number, ry: number = 0, y: number = 0) {
  B.push(x, y + gy(x, z), z, ry);
  box(0, 0, 0, 1.0, 0.5, 0.6, 0xd6b25a, PAT.STRAW);
  for (const s of [-0.25, 0.25]) box(s, -0.005, 0, 0.03, 0.51, 0.61, 0x9c7a3a);
  colBox(0, 0, 1.0, 0.6, 0, 0.5 + y);
  B.pop();
}
export function lampPost(x: number, z: number, o: GeomPropOptions = {}) {
  B.push(x, gy(x, z), z, o.ry || 0);
  cyl(0, 0, 0, 0.16, 0.2, 0.3, 6, 0x6a6458, PAT.STONE);
  cyl(0, 0.3, 0, 0.06, 0.08, 2.6, 6, WOOD.dark, PAT.BARK);
  box(0, 2.75, 0.25, 0.06, 0.06, 0.55, WOOD.dark, 0);
  colCirc(0, 0, 0.18, 0, 3);
  B.pop();
  B.push(x, gy(x, z), z, o.ry || 0);
  const e = lanternHang(0, 2.32, 0.48, {
    int: o.int ?? 7,
    range: 9,
    chain: 0.12,
  });
  B.pop();
  return e;
}
