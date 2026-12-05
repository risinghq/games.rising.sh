// The corn maze: its grid, carved from the prototype's seed so the maze is the same one, and the corn that fills it.
import * as THREE from "three";
import { PI, rng, M, prepGeo, instanced } from "../kit.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Stage, XZ } from "./stage.js";

const MZ = { x0: 0.3, z0: -19.8, u: 0.727, cols: 5, rows: 8 };
const GW = MZ.cols * 2 + 1,
  GH = MZ.rows * 2 + 1;

/** The maze's random stream. The ground colours continue it after the carve, as the prototype did. */
export const mazeStream = rng(11);

const maze: boolean[][] = Array.from({ length: GW }, () =>
  Array<boolean>(GH).fill(true),
);
const wallCell = (gx: number, gz: number) => maze[gx]?.[gz] === true;
const openCell = (gx: number, gz: number) => {
  const col = maze[gx];
  if (col) col[gz] = false;
};

(function carve(cx: number, cz: number) {
  openCell(cx * 2 + 1, cz * 2 + 1);
  const dirs = (
    [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] satisfies XZ[]
  )
    .map((d) => ({ d, k: mazeStream.rand() }))
    .sort((a, b) => a.k - b.k)
    .map((o) => o.d);
  for (const [dx, dz] of dirs) {
    const nx = cx + dx,
      nz = cz + dz;
    if (
      nx < 0 ||
      nz < 0 ||
      nx >= MZ.cols ||
      nz >= MZ.rows ||
      !wallCell(nx * 2 + 1, nz * 2 + 1)
    )
      continue;
    openCell(cx * 2 + 1 + dx, cz * 2 + 1 + dz);
    carve(nx, nz);
  }
})(2, 7);
openCell(5, GH - 1);
openCell(1, 0);

export const mazeWallAt = (x: number, z: number) => {
  const gx = Math.floor((x - MZ.x0) / MZ.u),
    gz = Math.floor((z - MZ.z0) / MZ.u);
  return gx >= 0 && gz >= 0 && gx < GW && gz < GH && wallCell(gx, gz);
};

// ~420 stalks, each drawn twice (the shadow pass too), so every triangle counts on a phone: no caps nobody sees
// (the stalk's ends, the tassel's base), and each leaf is one bent, double-sided strip instead of a paper-thin box
// (46 triangles a stalk, was 164; the same silhouette from every angle)
function stalkGeometry() {
  const gs: THREE.BufferGeometry[] = [
    new THREE.CylinderGeometry(0.03, 0.05, 1.7, 4, 1, true).translate(
      0,
      0.85,
      0,
    ),
    new THREE.ConeGeometry(0.06, 0.28, 4, 1, true).translate(0, 1.8, 0),
  ];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(0, 0.4 + i * 0.22, 0),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0, i * 2.3, 0.45 + (i % 2) * 0.25),
      ),
      new THREE.Vector3(1, 1, 1),
    );
    const leaf = new THREE.PlaneGeometry(0.62, 0.11, 2, 1)
      .rotateX(-PI / 2)
      .translate(0.29, 0, 0);
    const lp = leaf.getAttribute("position");
    for (let k = 0; k < lp.count; k++) {
      const x = lp.getX(k);
      lp.setY(k, lp.getY(k) - 0.35 * (x / 0.6) ** 2);
      if (x > 0.5) lp.setZ(k, lp.getZ(k) * 0.3);
    }
    gs.push(leaf.applyMatrix4(m));
  }
  gs.push(
    new THREE.CylinderGeometry(0.045, 0.045, 0.22, 5, 1, true)
      .rotateZ(0.5)
      .translate(0.06, 1.0, 0),
  );
  return mergeGeometries(gs.map((g) => prepGeo(g, new THREE.Matrix4())));
}

export function buildCorn({ root }: Stage) {
  const r = rng(400),
    corn: XZ[] = [];
  for (let gx = 0; gx < GW; gx++)
    for (let gz = 0; gz < GH; gz++) {
      if (!wallCell(gx, gz)) continue;
      for (const [ox, oz] of [
        [0.25, 0.25],
        [0.75, 0.25],
        [0.25, 0.75],
        [0.75, 0.75],
      ] satisfies XZ[])
        corn.push([
          MZ.x0 + (gx + ox) * MZ.u + r.rr(-0.08, 0.08),
          MZ.z0 + (gz + oz) * MZ.u + r.rr(-0.08, 0.08),
        ]);
    }
  instanced(
    stalkGeometry(),
    M(0xffffff, { side: THREE.DoubleSide }),
    corn,
    ([x, z], d) => {
      d.position.set(x, 0, z);
      d.rotation.y = r.rand() * PI * 2;
      d.scale.set(1, r.rr(0.85, 1.15), 1);
      return r.pick([0xc9b77a, 0xbfae70, 0xb2ad6c, 0xd2c286]);
    },
    true,
    root,
  );
}
