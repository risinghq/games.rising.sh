import * as THREE from "three";
import { R, TAU, UPV, V3, fbm2, pick, rnd } from "../core/shared.js";
import { WORLD, wFields } from "../core/terrain/layout.js";
import { wDowns, wFen, wGloam } from "../core/terrain/natural-height.js";
import { terrainH } from "../core/terrain/height-cache.js";
import { grassBlocked, grassDensity, grassTint } from "./grass-rules.js";
import { GRASS } from "./grass-state.js";

const _gm4 = new THREE.Matrix4(),
  _gq = new THREE.Quaternion(),
  _gs = new V3(),
  _gp = new V3(),
  _gc = new THREE.Color();
export function grassTile(tx: number, tz: number) {
  const TS = 32,
    geo = GRASS.geo,
    mat = GRASS.mat,
    scale = GRASS.scale;
  if (!geo || !mat) return null;
  const m4 = _gm4,
    q = _gq,
    s = _gs,
    p = _gp,
    c = _gc;
  {
    const cx = tx + TS / 2,
      cz = tz + TS / 2;
    if (Math.hypot(cx - WORLD.cx, cz - WORLD.cz) - TS * 0.71 > WORLD.r)
      return null;
    let dsum = 0;
    for (const [ox, oz] of [
      [0.25, 0.25],
      [0.75, 0.25],
      [0.25, 0.75],
      [0.75, 0.75],
      [0.5, 0.5],
    ] as const)
      dsum += grassDensity(tx + ox * TS, tz + oz * TS);
    const want = Math.round(TS * TS * (dsum / 5) * 1.05 * scale);
    if (want < 8) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, want);
    let n = 0,
      tries = 0;
    while (n < want && tries < want * 3) {
      tries++;
      const x = tx + R() * TS,
        z = tz + R() * TS;
      if (R() > grassDensity(x, z)) continue;
      if (grassBlocked(x, z)) continue;
      const dens = fbm2(x * 0.08 + 11, z * 0.08 - 4);
      if (dens < 0.38 && R() < 0.7) continue;
      p.set(x, terrainH(x, z) - 0.02, z);
      q.setFromAxisAngle(UPV, rnd(0, TAU));
      const k =
        rnd(0.7, 1.35) * (0.8 + dens * 0.5) * (wFen(x, z) > 0.5 ? 1.35 : 1);
      s.set(k, k * rnd(0.8, 1.3), k);
      m4.compose(p, q, s);
      mesh.setMatrixAt(n, m4);
      mesh.setColorAt(n, grassTint(x, z, c));
      n++;
    }
    if (!n) {
      mesh.dispose();
      return null;
    }
    mesh.count = n;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.computeBoundingSphere();
    return mesh;
  }
}
export function flowerBlock(tx: number, tz: number) {
  const FS = 96,
    fg = GRASS.fgeo,
    fmat = GRASS.fmat;
  if (!fg || !fmat) return null;
  const m4 = _gm4,
    q = _gq,
    s = _gs,
    p = _gp,
    c = _gc;
  {
    const fl = new THREE.InstancedMesh(fg, fmat, 700);
    let nf = 0;
    for (let patch = 0; patch < 26 && nf < 700; patch++) {
      const cx = tx + R() * FS,
        cz = tz + R() * FS;
      if (grassBlocked(cx, cz)) continue;
      const r0 = Math.hypot(cx, cz);
      if (r0 < 8) continue;
      const wd = wDowns(cx, cz),
        wfn = wFen(cx, cz),
        wg = wGloam(cx, cz),
        wf = wFields(cx, cz);
      if (wg > 0.5 && R() < 0.7) continue;
      const fcol =
        wd > 0.5
          ? pick([0x9a5ab8, 0xb87ad0, 0xf2e8c0])
          : wfn > 0.5
            ? pick([0xf2c94a, 0xf0e070, 0xf4f0e8])
            : wf > 0.5
              ? pick([0xd8433a, 0xc8302a, 0xf2c94a])
              : wg > 0.5
                ? 0x6ad8ff
                : pick([
                    0xe8e2f4, 0xf2c94a, 0xd8433a, 0x9b6ad8, 0xf09ab8, 0xffffff,
                  ]);
      for (let i = 0; i < 14 && nf < 700; i++) {
        const x = cx + rnd(-1.6, 1.6),
          z = cz + rnd(-1.6, 1.6);
        if (grassBlocked(x, z)) continue;
        p.set(x, terrainH(x, z), z);
        q.setFromAxisAngle(UPV, rnd(0, TAU));
        const k = rnd(0.8, 1.3);
        s.set(k, k * rnd(0.7, 1.3), k);
        m4.compose(p, q, s);
        fl.setMatrixAt(nf, m4);
        c.set(fcol).multiplyScalar(rnd(0.85, 1.1));
        fl.setColorAt(nf, c);
        nf++;
      }
    }
    if (!nf) {
      fl.dispose();
      return null;
    }
    fl.count = nf;
    fl.receiveShadow = true;
    fl.computeBoundingSphere();
    return fl;
  }
}
