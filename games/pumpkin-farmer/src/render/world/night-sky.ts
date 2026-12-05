// What shows only after dark: the lighthouse beam, the stars, and the billboard glows that the lamps above add to.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { PI, rng, billboards, glowTex } from "../kit.js";
import { PLACES } from "../../sim/layout.js";
import type { N5, Stage } from "./stage.js";

function beamGeometry() {
  const geo = mergeGeometries([
    new THREE.ConeGeometry(1.4, 18, 16, 6, true)
      .translate(0, -9, 0)
      .rotateZ(PI / 2),
    new THREE.ConeGeometry(1.4, 18, 16, 6, true)
      .translate(0, -9, 0)
      .rotateZ(-PI / 2),
  ]);
  // fade the beam out along its length
  const p = geo.getAttribute("position"),
    c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const f = Math.pow(1 - Math.min(1, Math.abs(p.getX(i)) / 18), 1.6);
    c.set([f, f, f], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return geo;
}

export function buildBeam({ root }: Stage) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xfff1c2,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const beam = new THREE.Mesh(beamGeometry(), mat);
  beam.position.set(PLACES.lighthouse.x, 7.22, PLACES.lighthouse.z);
  beam.visible = false;
  root.add(beam);
  return {
    sweep(t: number) {
      beam.rotation.y = t * 0.6;
    },
    setNight(g: number) {
      beam.visible = g > 0.05;
      mat.opacity = Math.max(0, g - 0.3) * 0.4;
    },
  };
}

export function buildStars({ root }: Stage) {
  const r = rng(800),
    a: number[] = [];
  for (let i = 0; i < 420; i++) {
    const th = r.rand() * PI * 2,
      ph = r.rr(0.05, 1.3),
      R = 160;
    a.push(
      Math.cos(th) * Math.cos(ph) * R,
      Math.sin(ph) * R,
      Math.sin(th) * Math.cos(ph) * R,
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xdfe6ff,
    size: 1.6,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
  });
  const stars = new THREE.Points(g, mat);
  stars.visible = false;
  root.add(stars);
  return {
    setNight(n: number) {
      mat.opacity = Math.max(0, n - 0.4) * 1.4;
      stars.visible = n > 0.4;
    },
  };
}

/** Every glow the builders collected becomes one additive billboard set. Build this after them. */
export function buildGlows({ root }: Stage, glows: N5[]) {
  const set = billboards(glows.length, {
    map: glowTex(),
    blending: THREE.AdditiveBlending,
  });
  glows.forEach(([x, y, z, s, k], i) => set.set(i, x, y, z, s, s, k));
  set.commit();
  set.mesh.visible = false;
  root.add(set.mesh);
  return {
    setNight(g: number) {
      set.uniforms.opacity.value = g * 0.85;
      set.mesh.visible = g > 0.02;
    },
  };
}
