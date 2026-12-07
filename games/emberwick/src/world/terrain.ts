import * as THREE from "three";
import { clamp } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { worldMat } from "../core/materials/world-material.js";
import { WORLD } from "../core/terrain/layout.js";
import { terrainHA } from "../core/terrain/pads.js";
import { HC, terrainH } from "../core/terrain/height-cache.js";
import { scene } from "../registry/scene.js";
import { groundColor, pathInfo, rockiness } from "./ground.js";
import { refreshGrass } from "./grass-lifecycle.js";

// ---- the ground: one mesh per tile so the far country frustum-culls --------------------------------
export let heightTex: THREE.DataTexture | null = null;
const TERRAIN: THREE.Mesh[] = [];
export function buildTerrain() {
  const { x0, z0, st, nx, nz, h: H, m: MT } = HC,
    N = nx * nz;
  if (!H || !MT) return;
  const nor = new Float32Array(N * 3),
    colA = new Float32Array(N * 3),
    pdA = new Float32Array(N * 4),
    hv = Float32Array.from(H);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i,
        x = x0 + i * st,
        z = z0 + j * st;
      const gx =
        (H[j * nx + Math.min(nx - 1, i + 1)]! -
          H[j * nx + Math.max(0, i - 1)]!) /
        (2 * st);
      const gz =
        (H[Math.min(nz - 1, j + 1) * nx + i]! -
          H[Math.max(0, j - 1) * nx + i]!) /
        (2 * st);
      const il = 1 / Math.sqrt(gx * gx + 1 + gz * gz);
      nor[k * 3] = -gx * il;
      nor[k * 3 + 1] = il;
      nor[k * 3 + 2] = -gz * il;
      const slope = Math.hypot(gx, gz),
        wx = x - WORLD.cx,
        wz = z - WORLD.cz;
      if (wx * wx + wz * wz > (WORLD.r + 46) ** 2) continue; // never seen
      const pm = pathInfo(x, z);
      hv[k] = H[k]! - pm * 0.03;
      const c = groundColor(x, z, H[k]!, pm, slope);
      colA[k * 3] = c.r;
      colA[k * 3 + 1] = c.g;
      colA[k * 3 + 2] = c.b;
      pdA[k * 4] = rockiness(x, z, slope) > 0.5 ? PAT.ROCK : PAT.GROUND;
      pdA[k * 4 + 2] = MT[k]! > 1.5 ? 1 : 0; // the mountain can be seen through around the player
    }
  const mat = worldMat({ rough: 0.96 }),
    T = Math.round(48 / st);
  for (let tj = 0; tj < nz - 1; tj += T)
    for (let ti = 0; ti < nx - 1; ti += T) {
      const i1 = Math.min(nx - 1, ti + T),
        j1 = Math.min(nz - 1, tj + T),
        w = i1 - ti + 1,
        d = j1 - tj + 1;
      const cx = x0 + ((ti + i1) / 2) * st - WORLD.cx,
        cz = z0 + ((tj + j1) / 2) * st - WORLD.cz;
      if (Math.hypot(cx, cz) - T * st * 0.71 > WORLD.r + 44) continue;
      const pos = new Float32Array(w * d * 3),
        nr = new Float32Array(w * d * 3),
        cl = new Float32Array(w * d * 3),
        uv = new Float32Array(w * d * 2),
        pd = new Float32Array(w * d * 4);
      for (let j = 0; j < d; j++)
        for (let i = 0; i < w; i++) {
          const k = (tj + j) * nx + ti + i,
            q = j * w + i,
            x = x0 + (ti + i) * st,
            z = z0 + (tj + j) * st;
          pos[q * 3] = x;
          pos[q * 3 + 1] = hv[k]!;
          pos[q * 3 + 2] = z;
          nr.set(nor.subarray(k * 3, k * 3 + 3), q * 3);
          cl.set(colA.subarray(k * 3, k * 3 + 3), q * 3);
          pd.set(pdA.subarray(k * 4, k * 4 + 4), q * 4);
          uv[q * 2] = x;
          uv[q * 2 + 1] = z;
        }
      const idx = new Uint32Array((w - 1) * (d - 1) * 6);
      let n = 0;
      for (let j = 0; j < d - 1; j++)
        for (let i = 0; i < w - 1; i++) {
          const a = j * w + i,
            b = a + 1,
            c = a + w,
            e = c + 1;
          idx[n++] = a;
          idx[n++] = c;
          idx[n++] = b;
          idx[n++] = b;
          idx[n++] = c;
          idx[n++] = e;
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(nr, 3));
      g.setAttribute("color", new THREE.BufferAttribute(cl, 3));
      g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      g.setAttribute("pd", new THREE.BufferAttribute(pd, 4));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      g.computeBoundingSphere();
      g.computeBoundingBox();
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      m.userData.tile = { ti, tj, w, d };
      scene.add(m);
      TERRAIN.push(m);
    }
  // heightmap for the water shader (depth below the surface gives colour, foam and clarity)
  const HN = 512,
    data = new Uint8Array(HN * HN * 4);
  for (let j = 0; j < HN; j++)
    for (let i = 0; i < HN; i++) {
      const x = HC.x0 + (i + 0.5) * ((HC.x1 - HC.x0) / HN),
        z = HC.z0 + (j + 0.5) * ((HC.z1 - HC.z0) / HN);
      data[(j * HN + i) * 4] = clamp((terrainH(x, z) + 3) / 4, 0, 1) * 255;
      data[(j * HN + i) * 4 + 3] = 255;
    }
  heightTex = new THREE.DataTexture(data, HN, HN, THREE.RGBAFormat);
  heightTex.magFilter = THREE.LinearFilter;
  heightTex.minFilter = THREE.LinearFilter;
  heightTex.needsUpdate = true;
}

// re-bake and re-colour a patch of ground (custom areas level ground and lay paths), then regrow its grass
export function terrainRefresh(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  rebake = true,
  noGrass = false,
) {
  const { x0: X0, z0: Z0, st, nx, nz } = HC,
    H = HC.h,
    MT = HC.m;
  if (!H || !MT) return;
  const i0 = clamp(Math.floor((x0 - X0) / st) - 1, 0, nx - 1),
    i1 = clamp(Math.ceil((x1 - X0) / st) + 1, 0, nx - 1);
  const j0 = clamp(Math.floor((z0 - Z0) / st) - 1, 0, nz - 1),
    j1 = clamp(Math.ceil((z1 - Z0) / st) + 1, 0, nz - 1);
  if (rebake)
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++)
        H[j * nx + i] = terrainHA(X0 + i * st, Z0 + j * st);
  const R2 = (WORLD.r + 46) ** 2;
  for (const m of TERRAIN) {
    const T = m.userData.tile;
    if (!T) continue;
    if (T.ti + T.w - 1 < i0 || T.ti > i1 || T.tj + T.d - 1 < j0 || T.tj > j1)
      continue;
    const g = m.geometry,
      aPos = g.getAttribute("position"),
      aNor = g.getAttribute("normal"),
      aCol = g.getAttribute("color"),
      aPd = g.getAttribute("pd"),
      P = aPos.array,
      Nn = aNor.array,
      C = aCol.array,
      PD = aPd.array;
    for (let j = Math.max(j0, T.tj); j <= Math.min(j1, T.tj + T.d - 1); j++)
      for (let i = Math.max(i0, T.ti); i <= Math.min(i1, T.ti + T.w - 1); i++) {
        const k = j * nx + i,
          q = (j - T.tj) * T.w + (i - T.ti),
          x = X0 + i * st,
          z = Z0 + j * st;
        const gx =
          (H[j * nx + Math.min(nx - 1, i + 1)]! -
            H[j * nx + Math.max(0, i - 1)]!) /
          (2 * st);
        const gz =
          (H[Math.min(nz - 1, j + 1) * nx + i]! -
            H[Math.max(0, j - 1) * nx + i]!) /
          (2 * st);
        const il = 1 / Math.sqrt(gx * gx + 1 + gz * gz);
        Nn[q * 3] = -gx * il;
        Nn[q * 3 + 1] = il;
        Nn[q * 3 + 2] = -gz * il;
        if ((x - WORLD.cx) ** 2 + (z - WORLD.cz) ** 2 > R2) {
          P[q * 3 + 1] = H[k]!;
          continue;
        }
        const pm = pathInfo(x, z),
          slope = Math.hypot(gx, gz);
        P[q * 3 + 1] = H[k]! - pm * 0.03;
        const c = groundColor(x, z, H[k]!, pm, slope);
        C[q * 3] = c.r;
        C[q * 3 + 1] = c.g;
        C[q * 3 + 2] = c.b;
        PD[q * 4] = rockiness(x, z, slope) > 0.5 ? PAT.ROCK : PAT.GROUND;
        PD[q * 4 + 2] = MT[k]! > 1.5 ? 1 : 0;
      }
    aPos.needsUpdate =
      aNor.needsUpdate =
      aCol.needsUpdate =
      aPd.needsUpdate =
        true;
    g.computeBoundingSphere();
    g.computeBoundingBox();
  }
  // the water shader's depth map
  const data = heightTex?.image.data;
  if (heightTex && data && rebake) {
    const HN = heightTex.image.width,
      sx = (HC.x1 - HC.x0) / HN,
      sz = (HC.z1 - HC.z0) / HN;
    const a0 = clamp(Math.floor((x0 - HC.x0) / sx) - 1, 0, HN - 1),
      a1 = clamp(Math.ceil((x1 - HC.x0) / sx) + 1, 0, HN - 1);
    const b0 = clamp(Math.floor((z0 - HC.z0) / sz) - 1, 0, HN - 1),
      b1 = clamp(Math.ceil((z1 - HC.z0) / sz) + 1, 0, HN - 1);
    for (let j = b0; j <= b1; j++)
      for (let i = a0; i <= a1; i++)
        data[(j * HN + i) * 4] =
          clamp(
            (terrainH(HC.x0 + (i + 0.5) * sx, HC.z0 + (j + 0.5) * sz) + 3) / 4,
            0,
            1,
          ) * 255;
    heightTex.needsUpdate = true;
  }
  if (!noGrass) refreshGrass(x0, x1, z0, z1);
}
