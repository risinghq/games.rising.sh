// Things that glow at night: jack-o'-lanterns, lantern posts, the string lights and the point lights under them.
// Each builder returns setNight(g), g being 0 by day to 1 at night.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  PI,
  M,
  C,
  PC,
  part,
  prepGeo,
  instanced,
  PG,
  STEM,
  CYL,
  BOX,
  type V3,
} from "../kit.js";
import { fogPatch } from "../fog.js";
import { GX, GZ, JACKS, LANTERNS, POLES, sailCorners } from "./placements.js";
import { noShadow, type Stage, type XZ } from "./stage.js";

function carvedFace() {
  const eye = new THREE.CircleGeometry(0.2, 3);
  const mouth = new THREE.Shape();
  mouth.moveTo(-0.42, 0.05);
  (
    [
      [-0.28, -0.08],
      [-0.18, 0.02],
      [-0.06, -0.1],
      [0.06, 0.0],
      [0.18, -0.1],
      [0.28, 0.02],
      [0.42, 0.05],
      [0.25, -0.28],
      [-0.25, -0.28],
    ] satisfies XZ[]
  ).forEach(([x, y]) => mouth.lineTo(x, y));
  const gs = [
    eye
      .clone()
      .rotateZ(PI / 2)
      .translate(-0.27, 0.28, 0),
    eye
      .clone()
      .rotateZ(PI / 2)
      .translate(0.27, 0.28, 0),
    new THREE.CircleGeometry(0.09, 3).rotateZ(PI / 2).translate(0, 0.08, 0),
    new THREE.ShapeGeometry(mouth).translate(0, -0.1, 0),
  ];
  return mergeGeometries(gs.map((g) => prepGeo(g, new THREE.Matrix4())));
}

export function buildJacks({ statics, glow }: Stage) {
  const faceMat = M(0x2a1a0e, { emissive: 0xff9a3c, emissiveIntensity: 0 }),
    faceGeo = carvedFace();
  for (const [x, y, z, ry] of JACKS) {
    const s = y > 0.9 ? 0.26 : 0.4;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    statics.add(g);
    part(PG, PC(0xd8762c), [0, 0, 0], [s, s * 0.95, s], [0, 0, 0], g);
    part(
      STEM,
      C(0x6e6a3e),
      [0, PG.userData.top * s * 0.95 - 0.02, 0],
      [s * 2.4, s * 2.4, s * 2.4],
      [0.3, 0, 0],
      g,
    );
    noShadow(
      part(
        faceGeo,
        faceMat,
        [0, 0.62 * s, 0.99 * s],
        [s * 0.9, s * 0.9, 1],
        [0, 0, 0],
        g,
      ),
    );
    glow(
      x + Math.sin(ry) * s,
      y + 0.6 * s,
      z + Math.cos(ry) * s,
      (2.2 * s) / 0.4,
      1,
    );
  }
  return {
    setNight: (g: number) => {
      faceMat.emissiveIntensity = g * 3.2;
    },
  };
}

export function buildLanterns({ statics, glow }: Stage) {
  const lanternMat = M(0x4a3d30, { emissive: 0xffc070, emissiveIntensity: 0 });
  for (const [x, z] of LANTERNS) {
    part(CYL, C(0x5a4a3c), [x, 0.8, z], [0.05, 1.6, 0.05], [0, 0, 0], statics);
    noShadow(
      part(
        BOX,
        lanternMat,
        [x, 1.72, z],
        [0.22, 0.28, 0.22],
        [0, 0, 0],
        statics,
      ),
    );
    part(
      new THREE.ConeGeometry(0.2, 0.16, 4),
      C(0x3e3b38),
      [x, 1.94, z],
      [1, 1, 1],
      [0, PI / 4, 0],
      statics,
    );
    glow(x, 1.72, z, 1.6, 0.9);
  }
  return {
    setNight: (g: number) => {
      lanternMat.emissiveIntensity = g * 3;
    },
  };
}

/** Wire between the poles and around the sail, with a bulb at each step and a glow at every third. */
export function buildStringLights({ root, statics, glow }: Stage) {
  const bulbs: THREE.Vector3[] = [],
    wire: number[] = [];
  const strand = (pts: V3[], sag: number, per: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i],
        p1 = pts[i + 1];
      if (!p0 || !p1) continue;
      const a = new THREE.Vector3(...p0),
        b = new THREE.Vector3(...p1);
      let prev = a.clone();
      for (let k = 1; k <= per; k++) {
        const u = k / per,
          p = a.clone().lerp(b, u);
        p.y -= sag * 4 * u * (1 - u);
        wire.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
        prev = p;
        if (k < per) {
          bulbs.push(p.clone().setY(p.y - 0.06));
          if (k % 3 === 0) glow(p.x, p.y - 0.06, p.z, 0.85, 0.6);
        }
      }
    }
  };
  POLES.forEach(([x, y, z]) =>
    part(CYL, C(0x6b5a4a), [x, y / 2, z], [0.06, y, 0.06], [0, 0, 0], statics),
  );
  strand(POLES, 0.5, 10);
  strand(
    [...sailCorners, ...sailCorners.slice(0, 1)].map(([x, y, z]): V3 => [
      x,
      y - 0.08,
      z,
    ]),
    0.2,
    6,
  );

  const bulbMat = M(0xfff3c4, { emissive: 0xffd27a, emissiveIntensity: 0.15 });
  instanced(
    new THREE.IcosahedronGeometry(0.045, 1),
    bulbMat,
    bulbs,
    (p, d) => {
      d.position.copy(p);
    },
    false,
    root,
  );
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(wire, 3));
  const lm = new THREE.LineBasicMaterial({ color: 0x3d3a36 });
  lm.onBeforeCompile = fogPatch;
  root.add(new THREE.LineSegments(g, lm));
  return {
    setNight: (n: number) => {
      bulbMat.emissiveIntensity = 0.15 + n * 3.4;
    },
  };
}

/** Warm point lights at the buildings, off by day. */
export function buildNightLights({ root }: Stage) {
  const lights = (
    [
      [-12, 1.3, -6],
      [-5, 1.8, -6.9],
      [-14, 1.4, -10.4],
      [GX, 2.2, GZ + 2.6],
      [4.3, 1.1, -7.2],
      [-15.2, 2.8, 19.3],
    ] satisfies V3[]
  ).map(([x, y, z]) => {
    const l = new THREE.PointLight(0xffa04a, 0, 9, 1.6);
    l.position.set(x, y, z);
    root.add(l);
    return l;
  });
  return {
    setNight: (g: number) => {
      for (const l of lights) l.intensity = g * 7;
    },
  };
}
