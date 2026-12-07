import * as THREE from "three";
import { PI, R, TAU, lerp, rnd, vary } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { worldMat } from "../core/materials/world-material.js";
import { Batch, OUT } from "../core/geometry/batches.js";
import { B } from "../core/geometry/builder.js";
import { box, cyl, sph } from "../core/geometry/primitives.js";
import { addCircW, addColW } from "../core/physics.js";
import { REG } from "../core/terrain/layout.js";
import { riverDist, segDist, wGloam } from "../core/terrain/natural-height.js";
import { inWorld, mountainH, terrainH } from "../core/terrain/height-cache.js";
import { MET } from "../props/context.js";
import { withLocal } from "../core/geometry/building-state.js";
import { NO_GRASS, scene } from "../registry/scene.js";
import { slopeAt } from "../world/ground.js";
import { plant } from "../vegetation/instancing.js";
import { GLOAM_PATH, LAMPS, SITES, THORNS } from "./region-types-paths.js";
import { brazier, wayfirePillar } from "./region-setpieces.js";
import { FAR_KEEP } from "./southfields/far-placement.js";

// ---- the Gloamwood -----------------------------------------------------------------------------------------------
function thornWall(id: string, x: number, z: number, ry: number, w = 5) {
  const b = new Batch(),
    y = terrainH(x, z);
  withLocal(() => {
    B.to(b);
    B.occ = 0;
    for (let i = 0; i < 26; i++) {
      const px = rnd(-w / 2, w / 2),
        pz = rnd(-0.5, 0.5),
        h = rnd(0.6, 2.1),
        a = rnd(0, TAU);
      B.push(
        px,
        terrainH(x + px * Math.cos(ry), z - px * Math.sin(ry)) - y - 0.1,
        pz,
        a,
        rnd(-0.5, 0.5),
        rnd(-0.6, 0.6),
      );
      cyl(0, 0, 0, 0.02, 0.06, h, 5, vary(0x2a2420, 0.15), PAT.BARK);
      for (let t = 0; t < 4; t++)
        cyl(0, h * rnd(0.2, 0.9), 0, 0, 0.025, 0.14, 3, 0x4a3a30, 0, {
          rz: PI / 2,
          ry: rnd(0, TAU),
        });
      B.pop();
    }
    for (let i = 0; i < 7; i++)
      sph(
        rnd(-w / 2, w / 2),
        rnd(0.3, 1.2),
        rnd(-0.4, 0.4),
        rnd(0.35, 0.6),
        vary(0x2a2a30, 0.1),
        PAT.LEAF,
        { det: 0, jit: 0.35, sy: 0.7 },
      );
  });
  const m = new THREE.Mesh(b.toGeometry(), worldMat({ rough: 0.95 }));
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  const col = addColW(
    x,
    z,
    w / 2,
    0.5,
    Math.cos(ry),
    -Math.sin(ry),
    y - 1,
    y + 2.5,
    "thorn",
  );
  const t = { id, x, y, z, ry, w, mesh: m, col, burnt: false };
  THORNS.push(t);
  return t;
}
function wispLamp(id: string, x: number, z: number) {
  const y = terrainH(x, z);
  B.reset();
  B.to(OUT);
  B.occ = 1;
  B.push(x, y, z, rnd(0, TAU));
  cyl(0, -0.2, 0, 0.18, 0.24, 1.75, 6, 0x5a5a5c, PAT.STONE);
  box(0, 1.55, 0, 0.42, 0.06, 0.42, 0x4a4a4c, PAT.STONE);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const)
    box(sx * 0.15, 1.6, sz * 0.15, 0.03, 0.42, 0.03, MET.iron, PAT.METAL);
  cyl(0, 2.02, 0, 0.0, 0.26, 0.2, 4, MET.iron, PAT.METAL, { r0: PI / 4 });
  box(0, 1.62, 0, 0.26, 0.36, 0.26, 0x4a8a6a, PAT.LEAD, { em: -0.25, occ: 0 });
  B.pop();
  addCircW(x, z, 0.25, y - 0.5, y + 2);
  const l = { id, x, y: y + 1.8, z, lit: false };
  LAMPS.push(l);
  return l;
}
export function buildGloamwood() {
  B.ground = 0;
  // the old path through the trees, with wisp-lamps along it and brambles across it
  const P = GLOAM_PATH;
  const legs = P.slice(0, -1).map((a, i) => {
    const b = P[i + 1]!;
    return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) };
  });
  const pathLength = legs.reduce((sum, leg) => sum + leg.len, 0);
  const along = (t: number): [number, number, number] => {
    // point at fraction t of the path, with the heading there
    let d = t * pathLength;
    for (const { a, b, len } of legs) {
      if (d <= len) {
        const k = d / len;
        return [
          lerp(a[0], b[0], k),
          lerp(a[1], b[1], k),
          Math.atan2(b[1] - a[1], b[0] - a[0]),
        ];
      }
      d -= len;
    }
    const end = P[P.length - 1]!;
    return [end[0], end[1], 0];
  };
  for (let i = 0; i < 8; i++) {
    const [x, z, a] = along(0.3 + i * 0.088),
      side = i % 2 ? 1 : -1;
    wispLamp(
      "lamp" + i,
      x - Math.sin(a) * side * 2.0,
      z + Math.cos(a) * side * 2.0,
    );
  }
  for (const [k, t] of [
    [0, 0.42],
    [1, 0.64],
    [2, 0.84],
  ] as const) {
    const [x, z, a] = along(t);
    thornWall("thorn" + k, x, z, -a + PI / 2, 5.4);
  }
  // the Hollow: a bowl in the wood, four braziers, the great dead tree
  const H = REG.hollow,
    hy = terrainH(H.x, H.z);
  SITES.hollow = { x: H.x, z: H.z, y: hy, braziers: [] };
  for (let k = 0; k < 4; k++) {
    const a = PI / 4 + (k * PI) / 2,
      x = H.x + Math.cos(a) * 8.5,
      z = H.z + Math.sin(a) * 8.5;
    B.reset();
    B.to(OUT);
    SITES.hollow.braziers.push(
      brazier(x, z, {
        id: "hollow" + k,
        kind: "gloam",
        label: "a gloam brazier",
        h: 1.1,
        s: 0.8,
      }),
    );
  }
  {
    const x = H.x + 5,
      z = H.z - 9.5,
      y = terrainH(x, z);
    B.reset();
    B.to(OUT);
    B.occ = 1;
    B.push(x, y - 0.2, z, 0.4);
    cyl(0, 0, 0, 1.0, 2.2, 7.5, 9, 0x1e1a1e, PAT.BARK);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      B.push(0, 0.1, 0, a);
      cyl(1.6, 0, 0, 0.3, 0.7, 2.6, 6, 0x1e1a1e, PAT.BARK, { rz: -1.2 });
      B.pop();
    }
    for (let i = 0; i < 5; i++) {
      const a = rnd(0, TAU);
      cyl(0, rnd(5, 7), 0, 0.12, 0.4, rnd(2.5, 4), 6, 0x1e1a1e, PAT.BARK, {
        ry: a,
        rz: rnd(0.7, 1.1),
      });
    }
    box(0, 0.4, 1.55, 1.2, 2.4, 0.4, 0x050405, 0, { occ: 0 }); // the hollow itself
    B.pop();
    addCircW(x, z, 2.1, y - 1, y + 8);
    SITES.greatTree = { x, z, y };
    SITES.cocoon = { x: x + 0.4, z: z + 2.6, y };
  }
  NO_GRASS.push({ x: H.x, z: H.z, r: 12 });
  FAR_KEEP.push({ x: H.x, z: H.z, r: 13 });
  // the wood itself
  const pathD = (x: number, z: number) => {
    let d = 1e9;
    for (let i = 0; i < P.length - 1; i++)
      d = Math.min(d, segDist(x, z, P[i]!, P[i + 1]!));
    return d;
  };
  let n = 0;
  for (let i = 0; i < 9000 && n < 400; i++) {
    const x = rnd(50, 172),
      z = rnd(-150, 10),
      w = wGloam(x, z);
    if (w < 0.22 || !inWorld(x, z)) continue;
    if (
      pathD(x, z) < 6.2 ||
      riverDist(x, z) < 9 ||
      mountainH(x, z) > 5 ||
      slopeAt(x, z) > 0.7
    )
      continue;
    let ok = true;
    for (const k of FAR_KEEP)
      if (Math.hypot(x - k.x, z - k.z) < k.r + 1) {
        ok = false;
        break;
      }
    if (!ok) continue;
    if (w < 0.55 && R() < 0.5) {
      plant(R() < 0.5 ? "pine" : "dead", x, z, rnd(0.9, 1.3));
      n++;
      continue;
    }
    plant("gloam", x, z, rnd(0.85, 1.35));
    n++;
    if (R() < 0.35)
      plant("shrooms", x + rnd(-1.5, 1.5), z + rnd(-1.5, 1.5), rnd(0.8, 1.3), {
        col: false,
        dy: 0,
      });
  }
  for (let i = 0; i < 40; i++) {
    const [x, z] = along(R()),
      o = rnd(2.6, 4.6) * (R() < 0.5 ? -1 : 1);
    plant("shrooms", x + o, z - o * 0.4, rnd(0.7, 1.0), { col: false, dy: 0 });
  }
  wayfirePillar("wf_gloam", 69.5, -11, "Gloamwood edge");
  B.ground = -1;
}
