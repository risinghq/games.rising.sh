import * as THREE from "three";
import { ModelBuilder, type Vec3 } from "./builder";
import {
  GM,
  GM_D,
  GM_L,
  BARREL,
  AMBER,
  WHITE,
  HAZ,
  HAZ_D,
  type Team,
  type ModelDef,
  partB,
  siteB,
  light,
} from "./model-kit";

export function uplinkModel(): ModelDef {
  const b = siteB();
  b.drum(1.06, 1.0, 0.14, 28, [0, 0.07, 0], GM_D, { bevel: 0.03 });
  b.cyl(0.9, 0.9, 0.03, 28, [0, 0.155, 0], GM);
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    b.box(
      0.32,
      0.05,
      0.11,
      [Math.cos(a) * 0.95, 0.15, Math.sin(a) * 0.95],
      i % 2 ? HAZ : HAZ_D,
      { rot: [0, -a - Math.PI / 2, 0] },
    );
  }
  b.drum(0.4, 0.3, 0.32, 8, [0, 0.32, 0], GM, { bevel: 0.03 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    light(b, [Math.cos(a) * 0.7, 0.18, Math.sin(a) * 0.7], 0.06);
  }
  const hull = b.build();
  const h = partB();
  h.cyl(0.08, 0.12, 0.3, 6, [0, 0.15, 0], GM_D);
  h.sphere(0.6, [0, 0.64, -0.395], GM_L, {
    w: 16,
    h: 4,
    phi: 0.85,
    rot: [Math.PI / 2 + 0.6, 0, 0],
  });
  h.torus(0.45, 0.03, [0, 0.416, -0.068], HAZ, { rot: [0.6, 0, 0], seg: 20 });
  h.tube(0.014, 0.42, 4, [0, 0.535, -0.24], GM_D, { rot: [0.6, 0, 0] });
  h.sphere(0.04, [0, 0.65, -0.41], AMBER, { glow: 1, w: 6, h: 4 });
  return {
    hull,
    turret: h.build(),
    mount: [0, 0.46, 0],
    muzzle: [0, 0.8, 0],
    rotors: [],
    height: 1.4,
  };
}

export function crateModel(): ModelDef {
  const b = siteB();
  b.block(0.5, 0.36, 0.5, [0, 0.19, 0], GM, { bevel: 0.03 });
  for (const y of [0.08, 0.3]) b.box(0.52, 0.06, 0.52, [0, y, 0], HAZ);
  for (const x of [-0.24, 0.24])
    for (const z of [-0.24, 0.24]) b.box(0.05, 0.38, 0.05, [x, 0.19, z], HAZ_D);
  b.block(0.52, 0.04, 0.52, [0, 0.39, 0], HAZ_D, { bevel: 0.012 });
  // hazard straps across the lid, so it reads from above
  b.box(0.5, 0.012, 0.08, [0, 0.414, 0], HAZ);
  b.box(0.08, 0.012, 0.5, [0, 0.414, 0], HAZ);
  b.cyl(0.05, 0.06, 0.05, 6, [0, 0.43, 0], AMBER, { glow: 1 });
  return {
    hull: b.build(),
    mount: [0, 0, 0],
    muzzle: [0, 0.4, 0],
    rotors: [],
    height: 0.5,
  };
}

/** Parachute canopy over its attachment point (the origin): eight gores, gold and cream. */
export function chuteGeo(): THREE.BufferGeometry {
  const b = new ModelBuilder();
  const r = 0.75;
  const theta = 1.05;
  const top = 1.25;
  for (let i = 0; i < 8; i++) {
    const g = new THREE.SphereGeometry(
      r,
      3,
      5,
      (i / 8) * Math.PI * 2,
      Math.PI / 4,
      0,
      theta,
    );
    b.add(g, [0, top - r * Math.cos(theta), 0], i % 2 ? 0xf2b632 : 0xece4cf, {
      scale: [1, 0.75, 1],
    });
  }
  const rimY = top - r * Math.cos(theta);
  const rimR = r * Math.sin(theta);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.cos(a) * rimR;
    const z = Math.sin(a) * rimR;
    const len = Math.hypot(x, rimY, z);
    const mid: Vec3 = [x / 2, rimY / 2, z / 2];
    const g = new THREE.CylinderGeometry(0.006, 0.006, len, 3);
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(x, rimY, z).normalize(),
    );
    const e = new THREE.Euler().setFromQuaternion(q);
    b.add(g, mid, 0xe8e2cc, { rot: [e.x, e.y, e.z] });
  }
  return b.build();
}

export function podModel(t: Team): ModelDef {
  const b = partB();
  b.cone(0.2, 0.22, 10, [0, 0.11, 0], GM_D, { rot: [Math.PI, 0, 0] });
  b.cyl(0.21, 0.2, 0.5, 10, [0, 0.47, 0], WHITE);
  b.cyl(0.215, 0.215, 0.09, 10, [0, 0.55, 0], t.main);
  b.drum(0.21, 0.18, 0.08, 10, [0, 0.76, 0], GM_D, { bevel: 0.015 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    b.box(
      0.02,
      0.16,
      0.12,
      [Math.cos(a) * 0.22, 0.7, Math.sin(a) * 0.22],
      GM_L,
      { rot: [0, -a, 0] },
    );
  }
  return {
    hull: b.build(),
    mount: [0, 0, 0],
    muzzle: [0, 0.4, 0],
    rotors: [],
    height: 0.8,
  };
}

export function podOpenModel(t: Team): ModelDef {
  const b = siteB();
  b.cyl(0.13, 0.15, 0.12, 10, [0, 0.06, 0], WHITE);
  b.cyl(0.07, 0.07, 0.02, 8, [0, 0.125, 0], 0x202328);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a) * 0.24;
    const z = Math.sin(a) * 0.24;
    b.box(0.16, 0.03, 0.26, [x, 0.05, z], GM_L, {
      rot: [0, -a + Math.PI / 2, 0.0],
    });
    b.box(0.14, 0.035, 0.05, [x * 1.1, 0.06, z * 1.1], t.main, {
      rot: [0, -a + Math.PI / 2, 0],
    });
  }
  return {
    hull: b.build(),
    mount: [0, 0, 0],
    muzzle: [0, 0.1, 0],
    rotors: [],
    height: 0.2,
  };
}

/**
 * Deterministic rubble for a destroyed building of `size` tiles: a cracked,
 * tilted foundation, broken wall stubs at the corners, a charred debris heap
 * in the middle, scattered chunks and bent girders.
 */
export function rubbleGeo(size: number, seed: number): THREE.BufferGeometry {
  let s = seed * 9301 + 49297;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const b = new ModelBuilder({ grade: 0.35, ao: [0.12, 0.35] });
  const half = size * 0.42;
  const concrete = [0x5a5650, 0x4c4843, 0x625d55];
  const charred = [0x262422, 0x1c1b1a, 0x2e2b28];
  const metal = [GM_D, GM, 0x3c3a37];
  const pick = (a: number[]) => a[Math.floor(rnd() * a.length)]!;
  // the scorched foundation, cracked into tilted, shifted plates (some missing)
  const plates = size + 1;
  const cell = (half * 2) / plates;
  for (let i = 0; i < plates; i++)
    for (let j = 0; j < plates; j++) {
      if (rnd() < 0.15) continue;
      const w = cell * (0.72 + rnd() * 0.2);
      const x = -half + cell * (i + 0.5) + (rnd() - 0.5) * cell * 0.2;
      const z = -half + cell * (j + 0.5) + (rnd() - 0.5) * cell * 0.2;
      b.block(
        w,
        0.05,
        w * (0.8 + rnd() * 0.25),
        [x, 0.012, z],
        rnd() < 0.5 ? 0x34312d : 0x2b2926,
        {
          rot: [
            (rnd() - 0.5) * 0.14,
            (rnd() - 0.5) * 0.5,
            (rnd() - 0.5) * 0.14,
          ],
          bevel: 0.012,
          edge: 1.2,
        },
      );
    }
  // broken wall stubs at the corners, ragged tops
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as [number, number][]) {
    if (rnd() < 0.3) continue;
    const cx = sx * half * 0.85;
    const cz = sz * half * 0.85;
    const col = pick(concrete);
    for (let k = 0; k < 3; k++) {
      const h = 0.1 + rnd() * 0.18 * Math.min(2, size);
      const along = (k - 1) * 0.12 * Math.min(2, size);
      const xz: [number, number] =
        rnd() < 0.5
          ? [cx - sx * along - sx * 0.12, cz]
          : [cx, cz - sz * along - sz * 0.12];
      b.block(
        0.11,
        h,
        0.11,
        [xz[0], h / 2, xz[1]],
        k === 1 ? pick(charred) : col,
        { rot: [0, rnd() * 0.3, (rnd() - 0.5) * 0.15], bevel: 0.02, edge: 1.2 },
      );
    }
  }
  // the heap: a low charred mound with concrete, panels and slag piled on it
  b.cone(
    half * 0.75,
    0.16 + size * 0.05,
    7,
    [0, 0.07 + size * 0.02, 0],
    pick(charred),
    { rot: [0, rnd() * 3, 0], scale: [1, 1, 0.85] },
  );
  const n = Math.round(8 + size * size * 4);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * half * 0.95;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const w = 0.07 + rnd() * 0.2 * Math.min(2, size);
    const h = 0.04 + rnd() * 0.12;
    const y = (1 - d / half) * (0.12 + size * 0.04);
    const r = rnd();
    b.block(
      w,
      h,
      w * (0.5 + rnd()),
      [x, y + h / 2, z],
      r < 0.3 ? pick(charred) : r < 0.55 ? pick(metal) : pick(concrete),
      {
        rot: [rnd() * 0.6, rnd() * 3, rnd() * 0.6],
        bevel: Math.min(w, h) * 0.2,
        edge: 1.2,
      },
    );
  }
  // torn armour panels standing up out of the heap
  for (let i = 0; i < 1 + size; i++) {
    const a = rnd() * Math.PI * 2;
    const d = rnd() * half * 0.5;
    const w = 0.14 + rnd() * 0.12 * size;
    b.block(
      w,
      w * 0.8,
      0.025,
      [Math.cos(a) * d, 0.12 + size * 0.03, Math.sin(a) * d],
      pick(metal),
      {
        rot: [(rnd() - 0.5) * 1.2, rnd() * 3, (rnd() - 0.5) * 0.8],
        bevel: 0.01,
        edge: 1.35,
      },
    );
  }
  // bent girders and pipes sticking out
  for (let i = 0; i < 2 + size * 2; i++) {
    const x = (rnd() - 0.5) * size * 0.7;
    const z = (rnd() - 0.5) * size * 0.7;
    const col = rnd() < 0.5 ? 0x5a3c2a : 0x45403a;
    b.box(0.035, 0.035, 0.3 + rnd() * 0.4 * size, [x, 0.12, z], col, {
      rot: [rnd() * 0.9 - 0.45, rnd() * 3, rnd() * 0.5],
    });
  }
  return b.build();
}

/**
 * Deterministic scrap pile, what a fallen Goliath scatters (and a Gantry
 * destroyed mid-build): a low mound of torn metal heaped with the gold and
 * rust scrap lumps the harvesters haul, a few bent armour plates standing up
 * out of it (one in the dead side's colour), a girder, a length of pipe, a
 * cog. About a tile across.
 */
export function scrapPileGeo(seed: number, t: Team): THREE.BufferGeometry {
  let s = seed * 7919 + 104729;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const b = new ModelBuilder({ grade: 0.3, ao: [0.1, 0.3] });
  const lumps = [0x8a6a3a, 0xb08a4a, 0x6e5a40, 0x9a7a44, 0xc9a65a, 0x7a6448];
  const metal = [GM_D, GM, 0x3c3a37, GM_L];
  const pick = (a: number[]) => a[Math.floor(rnd() * a.length)]!;
  const R = 0.46;
  b.cone(R, 0.2, 7, [0, 0.08, 0], 0x2e2b28, {
    rot: [0, rnd() * 3, 0],
    scale: [1, 1, 0.8 + rnd() * 0.3],
  });
  for (let i = 0; i < 16; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * R * 0.92;
    const w = 0.07 + rnd() * 0.09;
    const y = (1 - d / R) * 0.17 + 0.02;
    const col = rnd() < 0.62 ? pick(lumps) : pick(metal);
    b.box(
      w * 1.3,
      w * 0.8,
      w,
      [Math.cos(a) * d, y + w * 0.3, Math.sin(a) * d],
      col,
      { rot: [rnd() * 1.2, rnd() * 3, rnd() * 1.2] },
    );
  }
  for (let i = 0; i < 3; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 0.08 + rnd() * R * 0.5;
    const w = 0.16 + rnd() * 0.14;
    b.block(
      w,
      w * 0.75,
      0.025,
      [Math.cos(a) * d, 0.15, Math.sin(a) * d],
      i === 0 ? t.main : pick(metal),
      {
        rot: [(rnd() - 0.5) * 1.1, rnd() * 3, (rnd() - 0.5) * 0.9],
        bevel: 0.01,
        edge: 1.35,
      },
    );
  }
  b.box(
    0.04,
    0.04,
    0.5 + rnd() * 0.25,
    [(rnd() - 0.5) * 0.4, 0.12, (rnd() - 0.5) * 0.4],
    0x45403a,
    { rot: [rnd() * 0.6 - 0.3, rnd() * 3, rnd() * 0.5] },
  );
  b.tube(
    0.035,
    0.34,
    6,
    [(rnd() - 0.5) * 0.5, 0.08, (rnd() - 0.5) * 0.5],
    BARREL,
    { rot: [rnd() * 0.4, rnd() * 3, 0] },
  );
  b.drum(
    0.1,
    0.09,
    0.04,
    8,
    [(rnd() - 0.5) * 0.45, 0.06, (rnd() - 0.5) * 0.45],
    GM,
    { rot: [0.3 + rnd() * 0.4, 0, rnd() * 0.5] },
  );
  return b.build();
}
