import * as THREE from "three";
import { ModelBuilder, type Vec3 } from "../../src/game/three/builder";
import {
  GM_D,
  GM_L,
  AMBER,
  WHITE,
  TRACK,
  BARREL,
  type ModelDef,
} from "../../src/game/three/model-kit";
import type { TEAMS } from "../../src/game/three/model-kit";

export type Team = (typeof TEAMS)["blue"];
export const EXHAUST = 0xffa040;
export const GLASS = 0xcf7f2a;
export const partB = () => new ModelBuilder({ grade: 0.26 });
export const hullB = () => new ModelBuilder({ grade: 0.3, ao: [0.12, 0.4] });
export const light = (b: ModelBuilder, at: Vec3, s = 0.03, hex = AMBER) =>
  b.box(s, s * 0.8, s, at, hex, { glow: 1 });

/** An air-to-air missile along -Z: white body, team nose, dark cruciform tail fins. */
export function missile(
  b: ModelBuilder,
  at: Vec3,
  len: number,
  t: Team,
  r = 0.018,
): void {
  const [x, y, z] = at;
  b.tube(r, len, 6, [x, y, z], WHITE);
  b.cone(r, r * 2.6, 6, [x, y, z - len / 2 - r * 1.3], t.main, {
    rot: [-Math.PI / 2, 0, 0],
  });
  b.box(r * 3.4, 0.004, r * 1.8, [x, y, z + len / 2 - r], GM_D);
  b.box(0.004, r * 3.4, r * 1.8, [x, y, z + len / 2 - r], GM_D);
}

/** A glowing jet nozzle pointing +Z at `at`. */
export function nozzle(b: ModelBuilder, at: Vec3, r: number): void {
  b.tube(r, 0.06, 8, at, GM_D);
  b.sphere(r * 0.85, [at[0], at[1], at[2] + 0.03], EXHAUST, {
    glow: 1,
    w: 6,
    h: 4,
    scale: [1, 1, 0.7],
  });
}

/** Amber canopy bubble centred at `at`. */
export function canopy(b: ModelBuilder, at: Vec3, r = 0.04, len = 2.4): void {
  b.sphere(r, at, GLASS, { glow: 0.45, w: 8, h: 5, scale: [1, 0.65, len] });
}

/** A bomb along -Z: dark body, team nose, cruciform tail fins. */
export function bomb(b: ModelBuilder, at: Vec3, t: Team, r = 0.032): void {
  const [x, y, z] = at;
  b.tube(r, r * 4.5, 8, at, GM_D);
  b.sphere(r, [x, y, z - r * 2.25], t.main, { w: 6, h: 4 });
  b.box(r * 2.6, 0.005, r * 1.4, [x, y, z + r * 2.4], GM_D);
  b.box(0.005, r * 2.6, r * 1.4, [x, y, z + r * 2.4], GM_D);
}

/** A laser lance along -Z from z0 at height y: emitter block, barrel, three focusing coils, a glowing lens. */
export function lance(
  b: ModelBuilder,
  y: number,
  z0: number,
  len: number,
): void {
  b.block(0.1, 0.07, 0.1, [0, y, z0 - 0.03], GM_D, { bevel: 0.015 });
  b.tube(0.026, len, 6, [0, y, z0 - len / 2], BARREL);
  for (let i = 0; i < 3; i++)
    b.torus(0.042, 0.013, [0, y, z0 - len * (0.3 + i * 0.2)], GM_L, { seg: 8 });
  b.tube(0.038, 0.04, 8, [0, y, z0 - len - 0.01], GM_D);
  b.sphere(0.03, [0, y, z0 - len - 0.035], AMBER, { glow: 1, w: 6, h: 4 });
}

/** A tapered octagonal skirt, flat faces to the front, back and sides, `w` × `d` at its foot. */
export function skirt(
  b: ModelBuilder,
  w: number,
  d: number,
  h: number,
  taper: number,
  at: Vec3,
  hex: number,
  glow = 0,
): void {
  const k = 1 / Math.cos(Math.PI / 8);
  b.add(
    new THREE.CylinderGeometry(1 - taper, 1, h, 8, 1, false, Math.PI / 8),
    at,
    hex,
    { scale: [(w / 2) * k, 1, (d / 2) * k], glow },
  );
}

/** A chamfered-rectangle outline: half-widths at the front and back, half-length, corner cut. */
export function octo(
  hwF: number,
  hwB: number,
  hd: number,
  c: number,
): [number, number][] {
  return [
    [-hwF + c, -hd],
    [hwF - c, -hd],
    [hwF, -hd + c],
    [hwB, hd - c],
    [hwB - c, hd],
    [-hwB + c, hd],
    [-hwB, hd - c],
    [-hwF, -hd + c],
  ];
}

/** A propeller spinning about z: `n` blades and a hub. */
export function propGeo(r: number, n = 3): THREE.BufferGeometry {
  const b = new ModelBuilder();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    b.box(
      r,
      r * 0.24,
      0.008,
      [(Math.cos(a) * r) / 2, (Math.sin(a) * r) / 2, 0],
      0x1a1c1f,
      { rot: [0, 0, a] },
    );
  }
  b.cyl(r * 0.22, r * 0.22, 0.03, 6, [0, 0, 0], GM_L, {
    rot: [Math.PI / 2, 0, 0],
  });
  return b.build();
}

/** A barrel of length `len` from base point `at`, pitched up by `pitch`, along -Z (as models.ts). */
export function barrel(
  b: ModelBuilder,
  at: Vec3,
  r: number,
  len: number,
  pitch: number,
  hex: number,
  seg = 6,
): void {
  const dy = Math.sin(pitch);
  const dz = -Math.cos(pitch);
  b.tube(
    r,
    len,
    seg,
    [at[0], at[1] + (dy * len) / 2, at[2] + (dz * len) / 2],
    hex,
    { rot: [pitch, 0, 0] },
  );
}

/** End of a pitched barrel. */
export const barrelTip = (at: Vec3, len: number, pitch: number): Vec3 => [
  at[0],
  at[1] + Math.sin(pitch) * len,
  at[2] - Math.cos(pitch) * len,
];

/** Paired road wheels at ±x (as models.ts). */
export function wheels(
  b: ModelBuilder,
  x: number,
  y: number,
  r: number,
  w: number,
  zs: number[],
): void {
  for (const z of zs)
    for (const s of [1, -1]) {
      b.cyl(r, r, w, 10, [s * x, y, z], TRACK, { rot: [0, 0, Math.PI / 2] });
      b.cyl(r * 0.45, r * 0.45, w + 0.01, 6, [s * x, y, z], GM_L, {
        rot: [0, 0, Math.PI / 2],
      });
    }
}

/** Tracked running gear at ±x: track block, road wheels and, given a colour, a fender (as models.ts). */
export function tracks(
  b: ModelBuilder,
  x: number,
  w: number,
  h: number,
  len: number,
  z = 0,
  fender?: number,
): void {
  for (const s of [1, -1]) {
    b.block(w, h, len, [s * x, h / 2 + 0.01, z], TRACK, {
      bevel: h * 0.3,
      edge: 1.8,
    });
    const n = Math.max(3, Math.round(len / 0.16));
    for (let i = 0; i < n; i++) {
      const wz = z - len / 2 + (len * (i + 0.5)) / n;
      b.cyl(h * 0.32, h * 0.32, w + 0.012, 8, [s * x, h * 0.42, wz], GM_D, {
        rot: [0, 0, Math.PI / 2],
      });
    }
    if (fender !== undefined)
      b.block(
        w + 0.03,
        0.03,
        len * 0.86,
        [s * x, h + 0.025, z + len * 0.03],
        fender,
        { bevel: 0.012, edge: 1.35 },
      );
  }
}

/** A round strut from `a` to `b` (legs). */
export function strut(
  m: ModelBuilder,
  a: Vec3,
  c: Vec3,
  r: number,
  hex: number,
): void {
  const d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  const len = d.length();
  const e = new THREE.Euler().setFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      d.normalize(),
    ),
  );
  m.cyl(
    r,
    r,
    len,
    6,
    [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2],
    hex,
    { rot: [e.x, e.y, e.z] },
  );
}

/** A mortar tube from `at` pitched up: barrel, a team band, a thick muzzle ring. Returns the muzzle. */
export function tube(
  b: ModelBuilder,
  at: Vec3,
  r: number,
  len: number,
  pitch: number,
  t: Team,
): Vec3 {
  barrel(b, at, r, len, pitch, BARREL, 8);
  barrel(
    b,
    barrelTip(at, len * 0.3, pitch),
    r * 1.1,
    len * 0.18,
    pitch,
    t.main,
    8,
  );
  barrel(b, barrelTip(at, len - 0.03, pitch), r * 1.2, 0.045, pitch, GM_D, 8);
  return barrelTip(at, len, pitch);
}

/** A standing shell: grey case, amber tip. */
export function shell(b: ModelBuilder, at: Vec3, r = 0.016): void {
  b.cyl(r, r, r * 4, 6, at, GM_L);
  b.cone(r, r * 2, 6, [at[0], at[1] + r * 3, at[2]], AMBER, { glow: 0.4 });
}

/** Mirror a 2D outline (points with x ≥ 0) to the left side. */
export const mirror = (pts: [number, number][]): [number, number][] =>
  pts.map(([x, z]) => [-x, z] as [number, number]).reverse();

export type Kind = "raptor" | "lancer" | "hornet" | "flak-crawler" | "mortar";
export type Design = {
  kind: Kind;
  id: string;
  name: string;
  blurb: string;
  make: (t: Team) => ModelDef;
};
