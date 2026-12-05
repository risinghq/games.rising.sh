import * as THREE from "three";
import type { Faction } from "../../sim/types";
import { ModelBuilder, type Vec3 } from "./builder";

export const GM = 0x50575f;
export const GM_D = 0x31353b;
export const GM_L = 0x747d87;
export const TRACK = 0x1c1e21;
export const BARREL = 0x2a2d31;
export const AMBER = 0xff9c1f;
export const WHITE = 0xd6dbe1;
export const HAZ = 0xe0b23a;
export const HAZ_D = 0x2b2a28;
export const GREEN = 0x5dff8a;
/** Amber-tinted cockpit glass (lit a little from inside). */
export const GLASS = 0xcf7f2a;
export const EXHAUST = 0xffa040;

export interface Team {
  main: number;
  dark: number;
  light: number;
}

export const TEAMS: Record<Faction, Team> = {
  blue: { main: 0x2a6cf2, dark: 0x1a3f94, light: 0x7aacff },
  red: { main: 0xe0322e, dark: 0x8c1c16, light: 0xff7a62 },
  // (a four-player map's other two: emerald and violet, clear of the amber lights and the gold of neutral Uplinks)
  green: { main: 0x1fae4c, dark: 0x0f5c28, light: 0x6fe08f },
  purple: { main: 0x8a42f0, dark: 0x4a1f94, light: 0xbb8cff },
};

/** Whose paint a team palette is. */
export const teamFaction = (t: Team): Faction =>
  (Object.keys(TEAMS) as Faction[]).find((f) => TEAMS[f] === t) ?? "blue";

/** A spinning part: geometry pivoting at its own origin, placed at `at`, spinning about `axis`. */
export interface Rotor {
  geo: THREE.BufferGeometry;
  at: Vec3;
  axis: "y" | "z";
  speed: number;
}

export interface ModelDef {
  hull: THREE.BufferGeometry;
  /** Rotating turret / head, pivoting at its origin, mounted at `mount` in hull space. */
  turret?: THREE.BufferGeometry;
  mount: Vec3;
  /** Muzzle point in turret space (or hull space without a turret). */
  muzzle: Vec3;
  rotors: Rotor[];
  /** Harvester's scrap load (shown when full). */
  cargo?: THREE.BufferGeometry;
  /**
   * Condor's rear ramp: hinged at `hinge`, closed pointing up; it opens by
   * turning +x (down and back) to `open` rad. `tip` is its lip in ramp space
   * (where squads step off and climb aboard).
   */
  ramp?: { geo: THREE.BufferGeometry; hinge: Vec3; open: number; tip: Vec3 };
  /**
   * Further moving parts, by name (the Gantry's scaffold arms, crane jib and
   * hook, its floor lights lit and dark): each a pivot at `at` in its
   * parent's space (another part, or the hull), its geometry built about
   * that pivot. Parents come first.
   */
  parts?: Record<
    string,
    { geo: THREE.BufferGeometry; at: Vec3; parent?: string }
  >;
  /** Model height, for labels and bars. */
  height: number;
}

// ------------------------------------------------------------ helpers ---

/** Ground hulls: per-part grade plus contact occlusion near the ground. */
export const hullB = () => new ModelBuilder({ grade: 0.3, ao: [0.12, 0.4] });
/** Turrets, heads and aircraft: per-part grade only (their origin isn't the ground). */
export const partB = () => new ModelBuilder({ grade: 0.26 });
/** Buildings and objectives: a gentler grade, occlusion over a taller band. */
export const siteB = () => new ModelBuilder({ grade: 0.22, ao: [0.3, 0.38] });

/**
 * Rear rotor rings: halfway from the team's dark shade to its main colour, so
 * the front pair still reads as the nose but the rear stays team-bright over
 * dark ground (team-dark alone sinks into ash and shadow).
 */
export function rearRing(t: Team): number {
  return ((t.main >> 1) & 0x7f7f7f) + ((t.dark >> 1) & 0x7f7f7f);
}

/** A barrel of length `len` from base point `at`, pitched up by `pitch`, along -Z. */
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
export function barrelTip(at: Vec3, len: number, pitch: number): Vec3 {
  return [at[0], at[1] + Math.sin(pitch) * len, at[2] - Math.cos(pitch) * len];
}

export function wheels(
  b: ModelBuilder,
  x: number,
  y: number,
  r: number,
  w: number,
  zs: number[],
): void {
  for (const z of zs) {
    b.cyl(r, r, w, 10, [x, y, z], TRACK, { rot: [0, 0, Math.PI / 2] });
    b.cyl(r, r, w, 10, [-x, y, z], TRACK, { rot: [0, 0, Math.PI / 2] });
    b.cyl(r * 0.45, r * 0.45, w + 0.01, 6, [x, y, z], GM_L, {
      rot: [0, 0, Math.PI / 2],
    });
    b.cyl(r * 0.45, r * 0.45, w + 0.01, 6, [-x, y, z], GM_L, {
      rot: [0, 0, Math.PI / 2],
    });
  }
}

/** A tracked running gear: track block, road wheels and a team fender. */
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

export function light(b: ModelBuilder, at: Vec3, s = 0.03, hex = AMBER): void {
  b.box(s, s * 0.8, s, at, hex, { glow: 1 });
}

/** A rotor: two crossed blades and a hub. */
export function rotorGeo(
  r: number,
  axis: "y" | "z" = "y",
): THREE.BufferGeometry {
  const b = new ModelBuilder();
  const rot: Vec3 = axis === "z" ? [Math.PI / 2, 0, 0] : [0, 0, 0];
  b.box(r * 2, 0.008, r * 0.18, [0, 0, 0], 0x1a1c1f, { rot });
  b.box(r * 0.18, 0.008, r * 2, [0, 0, 0], 0x1a1c1f, { rot });
  b.cyl(r * 0.22, r * 0.22, 0.03, 6, [0, 0, 0], GM_L, { rot });
  return b.build();
}

/** An outline drawn on the right (x ≥ 0), or mirrored to the left for `s` -1 (wound the same way). */
export function sided(pts: [number, number][], s: number): [number, number][] {
  return s > 0 ? pts : pts.map(([x, z]): [number, number] => [-x, z]).reverse();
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

/** A glowing jet nozzle pointing back (+Z) at `at`. */
export function nozzle(b: ModelBuilder, at: Vec3, r: number): void {
  b.tube(r, 0.06, 8, at, GM_D);
  b.sphere(r * 0.85, [at[0], at[1], at[2] + 0.03], EXHAUST, {
    glow: 1,
    w: 6,
    h: 4,
    scale: [1, 1, 0.7],
  });
}

/** An air-to-air missile along -Z: white body, team nose, dark cruciform tail fins. */
export function missile(
  b: ModelBuilder,
  at: Vec3,
  len: number,
  t: Team,
  r = 0.018,
): void {
  const [x, y, z] = at;
  b.tube(r, len, 6, at, WHITE);
  b.cone(r, r * 2.6, 6, [x, y, z - len / 2 - r * 1.3], t.main, {
    rot: [-Math.PI / 2, 0, 0],
  });
  b.box(r * 3.4, 0.004, r * 1.8, [x, y, z + len / 2 - r], GM_D);
  b.box(0.004, r * 3.4, r * 1.8, [x, y, z + len / 2 - r], GM_D);
}

/** A round strut from `a` to `c` (legs, stabilisers). */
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

/** A standing shell: grey case, amber tip. */
export function shell(b: ModelBuilder, at: Vec3, r = 0.016): void {
  b.cyl(r, r, r * 4, 6, at, GM_L);
  b.cone(r, r * 2, 6, [at[0], at[1] + r * 3, at[2]], AMBER, { glow: 0.4 });
}

/**
 * The Flak Crawler's six legs (its ModelDef.parts, each pivoting at its hip),
 * as the walk needs them (render/entities/): the side (+1 right), which
 * tripod it steps with (front and back on one side, the middle on the other)
 * and its angle out from the side (front legs negative, toward -Z).
 */
export interface CrawlerLeg {
  name: string;
  side: 1 | -1;
  tripod: 0 | 1;
  angle: number;
}
export const CRAWLER_LEGS: readonly CrawlerLeg[] = ([1, -1] as const).flatMap(
  (side) =>
    [-0.8, 0, 0.8].map((angle, i): CrawlerLeg => ({
      name: `leg${side > 0 ? "R" : "L"}${i}`,
      side,
      tripod: side > 0 === (i !== 1) ? 0 : 1,
      angle,
    })),
);

/**
 * The Condor's troop bay, in model space: deck and bench-top heights, the
 * gunwales' top, the benches' x, the bay's inner width, the front and rear of
 * its open roof (z), and the ramp's hinge under the tail and its width.
 */
export const CONDOR_BAY = {
  floor: -0.1,
  bench: -0.064,
  wall: 0.0,
  benchX: 0.136,
  w: 0.34,
  z0: -0.31,
  z1: 0.17,
  ramp: 0.34,
  rampW: 0.27,
};

const defs = new Map<string, ModelDef>();

/** Builds a model once per key; every instance shares the geometry. */
export function cachedDef(key: string, make: () => ModelDef): ModelDef {
  let d = defs.get(key);
  if (!d) {
    d = make();
    defs.set(key, d);
  }
  return d;
}
