// The beehives, the wildflower strips behind them, and the bees that commute between hive and bloom.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  PI,
  lerp,
  rng,
  M,
  C,
  VC,
  part,
  prepGeo,
  mergeLocal,
  instanced,
  dummy,
  ICO0,
  BOX,
  type V3,
} from "../kit.js";
import { PLACES } from "../../sim/layout.js";
import type { Stage, XZ } from "./stage.js";

const HV = PLACES.hives,
  HIVE_X = -4.8,
  HIVE_Z = -16.25,
  BUILT_HIVES = 4;
// the 4 built hives, then the 2 spots the shop can fill (layout.PLACES.hives)
const HIVE_COLS: XZ[] = [
  [0xa8c6c0, 0xefe5c8],
  [0xe9d18a, 0xa8c6c0],
  [0xefe5c8, 0xe2a68f],
  [0xe2a68f, 0xe9d18a],
  [0xa8c6c0, 0xe9d18a],
  [0xefe5c8, 0xa8c6c0],
];

export const HIVES_AT = { x: HIVE_X, z: HIVE_Z };

function addHives(g: THREE.Group, from: number, to: number) {
  const r = rng(300 + from);
  for (let i = from; i < to; i++) {
    const h = HV[i],
      cols = HIVE_COLS[i];
    if (!h || !cols) continue;
    const x = h[0] - g.position.x,
      z = h[1] - g.position.z,
      ry = r.rr(-0.15, 0.15);
    part(BOX, C(0x6b5a4a), [x, 0.12, z], [0.9, 0.24, 0.75], [0, ry, 0], g);
    part(BOX, C(cols[0]), [x, 0.5, z], [0.78, 0.52, 0.64], [0, ry, 0], g);
    part(BOX, C(cols[1]), [x, 0.96, z], [0.78, 0.4, 0.64], [0, ry, 0], g);
    part(BOX, C(0xf1ede4), [x, 1.21, z], [0.9, 0.1, 0.76], [0, ry, 0], g);
    part(
      BOX,
      C(0x3a3330),
      [x, 0.3, z + 0.32],
      [0.4, 0.06, 0.04],
      [0, ry, 0],
      g,
    );
  }
  mergeLocal(g, true);
}

/** The four built hives are one tappable hero. The shop's two extra hives show as the farm buys them. */
export function buildHives({ root, hero }: Stage) {
  addHives(hero("hives", HIVE_X, 0, HIVE_Z), 0, BUILT_HIVES);
  const extra = [4, 5].map((i) => {
    const g = new THREE.Group();
    g.position.set(HIVE_X, 0, HIVE_Z);
    root.add(g);
    addHives(g, i, i + 1);
    g.visible = false;
    return g;
  });
  return {
    /** How many hives stand, 4..6. */
    show(count: number) {
      extra.forEach((g, i) => (g.visible = count > BUILT_HIVES + i));
    },
  };
}

export function buildMeadow({ root }: Stage) {
  const r = rng(310),
    flowers: XZ[] = [];
  for (let i = 0; i < 140; i++)
    flowers.push([r.rr(-9, -0.6), r.rr(-19.4, -17.6)]);
  for (let i = 0; i < 40; i++)
    flowers.push([r.rr(12, 19.5), r.rr(-19.5, -11.5)]);
  instanced(
    ICO0,
    M(0xffffff),
    flowers,
    ([x, z], d) => {
      d.position.set(x, (x > 11 ? 2.85 : 0.08) + r.rr(0, 0.15), z);
      d.scale.setScalar(r.rr(0.05, 0.09));
      return r.pick([0x9d86b8, 0xe8c95a, 0xf4f1ea, 0xd98aa0]);
    },
    false,
    root,
  );
}

function beeGeometry() {
  const parts: [THREE.BufferGeometry, V3, V3, number][] = [
    [ICO0, [0, 0, 0], [0.06, 0.055, 0.085], 0xf2c14e],
    [ICO0, [0, 0.005, 0.07], [0.045, 0.045, 0.045], 0x2d2a26],
    [ICO0, [0.06, 0.05, 0], [0.06, 0.012, 0.035], 0xffffff],
    [ICO0, [-0.06, 0.05, 0], [0.06, 0.012, 0.035], 0xffffff],
  ];
  return mergeGeometries(
    parts.map(([g, p, s, hex]) =>
      prepGeo(
        g,
        new THREE.Matrix4().compose(
          new THREE.Vector3(...p),
          new THREE.Quaternion(),
          new THREE.Vector3(...s),
        ),
        new THREE.Color(hex),
      ),
    ),
  );
}

const BEES = 26;
const MEADOW = (() => {
  const r = rng(320);
  return Array.from(
    { length: 12 },
    () => new THREE.Vector3(r.rr(-8, -1), 0.4, r.rr(-19, -17.8)),
  );
})();
const HOMES = HV.map(([x, z]) => new THREE.Vector3(x, 0.9, z));

export function buildBees({ root }: Stage) {
  const mesh = new THREE.InstancedMesh(beeGeometry(), VC, BEES);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  root.add(mesh);
  const r = rng(321);
  const bees = Array.from({ length: BEES }, (_, i) => ({
    hive: i % 6,
    bloomIdx: i * 7,
    cur: null as THREE.Vector3 | null,
    r: r.rr(0.4, 1.0),
    a: r.rr(0.6, 1.4),
    b: r.rr(0.8, 1.8),
    p: r.rand() * 10,
    commute: r.rr(0.12, 0.22),
  }));
  const at = new THREE.Vector3();
  let awake = 1;

  return {
    /** Bees fly only when Marlene is thin (fog < 0.6, design §5) and never at night. Only hives that stand send bees. */
    update(
      t: number,
      dt: number,
      o: {
        fog: number;
        night: number;
        hives: number;
        bloom: THREE.Vector3[] | null | undefined;
      },
    ) {
      awake = lerp(
        awake,
        o.fog < 0.6 && o.night < 0.6 ? 1 : 0,
        Math.min(1, dt * 2),
      );
      const bloom = o.bloom?.length ? o.bloom : MEADOW;
      bees.forEach((b, i) => {
        const show = awake > 0.02 && b.hive < o.hives;
        const c = 0.5 - 0.5 * Math.cos(t * b.commute * PI * 2 + b.p);
        // ease toward the current flower so bees don't jump when a row starts or stops blooming
        const target = bloom[b.bloomIdx % bloom.length],
          home = HOMES[b.hive];
        if (!target || !home) return;
        const cur = (b.cur ??= target.clone());
        cur.lerp(target, Math.min(1, dt * 0.6));
        at.copy(home).lerp(cur, c);
        dummy.position.set(
          at.x + Math.sin(t * b.a * 3 + b.p) * b.r * 0.5,
          at.y + 0.25 * Math.sin(t * b.b * 2 + b.p),
          at.z +
            Math.sin(t * b.b * 3 + b.p) *
              Math.cos(t * b.a * 3 + b.p) *
              b.r *
              0.5,
        );
        dummy.rotation.set(0, t * b.a * 3 + b.p, 0);
        dummy.scale.setScalar(show ? 1.4 * awake : 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
