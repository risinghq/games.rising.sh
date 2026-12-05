// The barn: a tappable hero with open doors and two lit windows.
import * as THREE from "three";
import { PI, M, C, part, mergeLocal, BOX } from "../kit.js";
import { PLACES } from "../../sim/layout.js";
import { noShadow, type Stage, type XZ } from "./stage.js";

export function buildBarn({ hero }: Stage) {
  const glowMat = M(0x3b2f26, { emissive: 0xff9a45, emissiveIntensity: 0 });
  const g = hero("barn", PLACES.barn.x, 0, PLACES.barn.z),
    bw = 3.25,
    depth = 5.5;
  const prof = [
    [-bw, 0],
    [bw, 0],
    [bw, 3],
    [2.35, 4.35],
    [0, 5.2],
    [-2.35, 4.35],
    [-bw, 3],
  ] satisfies XZ[];
  const s = new THREE.Shape();
  prof.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const eg = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  eg.translate(0, 0, -depth / 2);
  part(eg, C(0xa6574a), [0, 0, 0], [1, 1, 1], [0, 0, 0], g);

  const roof = C(0x5d6168);
  const edge = [
    [-bw, 3],
    [-2.35, 4.35],
    [0, 5.2],
    [2.35, 4.35],
    [bw, 3],
  ] satisfies XZ[];
  for (let i = 0; i < 4; i++) {
    const e0 = edge[i],
      e1 = edge[i + 1];
    if (!e0 || !e1) continue;
    const [ax, ay] = e0,
      [bx, by] = e1,
      dx = bx - ax,
      dy = by - ay,
      L = Math.hypot(dx, dy);
    part(
      BOX,
      roof,
      [(ax + bx) / 2 - (dy / L) * 0.08, (ay + by) / 2 + (dx / L) * 0.08, 0],
      [L + 0.24, 0.16, depth + 0.5],
      [0, 0, Math.atan2(dy, dx)],
      g,
    );
  }

  const white = C(0xf1ede4),
    fz = depth / 2;
  part(BOX, white, [0, 1.25, fz + 0.03], [2.4, 2.55, 0.06], [0, 0, 0], g);
  noShadow(
    part(BOX, glowMat, [0, 1.2, fz + 0.05], [2.0, 2.3, 0.06], [0, 0, 0], g),
  );
  for (const sx of [-1, 1]) {
    // open door leaves
    const leaf = new THREE.Group();
    leaf.position.set(sx * 1.0, 0, fz + 0.06);
    leaf.rotation.y = sx * 1.15;
    g.add(leaf);
    part(
      BOX,
      C(0x8a463b),
      [sx * 0.5, 1.2, 0],
      [1.0, 2.3, 0.08],
      [0, 0, 0],
      leaf,
    );
    part(
      BOX,
      white,
      [sx * 0.5, 1.2, 0.05],
      [0.08, 2.5, 0.05],
      [0, 0, 0.42 * sx],
      leaf,
    );
  }
  part(BOX, white, [0, 3.55, fz + 0.03], [1.1, 1.0, 0.06], [0, 0, 0], g);
  noShadow(
    part(BOX, glowMat, [0, 3.55, fz + 0.05], [0.8, 0.72, 0.06], [0, 0, 0], g),
  );
  part(BOX, white, [0, 5.45, 0], [0.8, 0.7, 0.8], [0, 0, 0], g);
  part(
    new THREE.ConeGeometry(0.68, 0.6, 4),
    roof,
    [0, 6.1, 0],
    [1, 1, 1],
    [0, PI / 4, 0],
    g,
  );
  mergeLocal(g, true);

  return {
    setNight: (g: number) => {
      glowMat.emissiveIntensity = g * 1.6;
    },
  };
}
