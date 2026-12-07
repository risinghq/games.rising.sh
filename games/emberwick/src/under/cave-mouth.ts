// ---- the cave mouth on the mountainside (surface layer) --------------------------------------------
import * as THREE from "three";
import { PI, pick, rnd, sstep, vary } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { B } from "../core/geometry/builder.js";
import { box, cyl, sph, torus } from "../core/geometry/primitives.js";
import { addCircW, colCirc } from "../core/physics.js";
import { MOUTH } from "../core/terrain/layout.js";
import { WOOD, gy } from "../props/context.js";
import { scene } from "../registry/scene.js";
import { OUT } from "../core/geometry/batches.js";
import { UGP } from "./state.js";
import { bones } from "./props/remains.js";

function signTexture() {
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 128;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#6b4a2e";
  g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = i % 2 ? "rgba(0,0,0,0.12)" : "rgba(255,220,170,0.07)";
    g.fillRect(0, i * 26, 256, 2);
  }
  g.fillStyle = "#3a0f0a";
  g.font = 'bold 58px Georgia, "Times New Roman", serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.save();
  g.translate(128, 50);
  g.rotate(-0.04);
  g.fillText("TROLL", 0, 0);
  g.restore();
  g.font = "italic 26px Georgia, serif";
  g.fillText("do not wake", 128, 100);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function buildCaveMouth() {
  const F = MOUTH.F,
    mx = MOUTH.x,
    mz = MOUTH.z;
  B.reset();
  B.to(OUT);
  B.occ = 1;
  B.ground = 0;
  // a rough arch: two standing stones and a lintel jammed across them
  for (const s of [-1, 1]) {
    sph(mx + s * 3.25, F + 0.6, mz + 0.7, 1.4, vary(0x7f786e, 0.06), PAT.ROCK, {
      det: 1,
      jit: 0.22,
      sy: 2.7,
      sx: 0.9,
      ry: s * 0.3,
      rz: -s * 0.1,
      occ: 1,
    });
    sph(mx + s * 4.3, F - 0.2, mz + 1.6, 1.1, vary(0x857e74, 0.06), PAT.ROCK, {
      det: 1,
      jit: 0.25,
      sy: 1.1,
      occ: 1,
    });
    addCircW(mx + s * 3.25, mz + 0.7, 1.2, F - 1, F + 5);
  }
  sph(mx, F + 5.6, mz + 0.2, 1.3, 0x7a736a, PAT.ROCK, {
    det: 1,
    jit: 0.2,
    sx: 3.0,
    sy: 0.6,
    sz: 1.0,
    occ: 1,
  });
  sph(mx - 2.0, F + 6.3, mz - 0.4, 1.1, 0x857e74, PAT.ROCK, {
    det: 1,
    jit: 0.25,
    sy: 0.8,
    occ: 1,
  });
  sph(mx + 2.1, F + 6.2, mz - 0.6, 1.0, 0x6f695f, PAT.ROCK, {
    det: 1,
    jit: 0.25,
    sy: 0.9,
    occ: 1,
  });
  for (let i = 0; i < 5; i++)
    cyl(
      mx - 1.6 + i * 0.8,
      F + 4.95,
      mz + 0.6,
      0.0,
      0.09,
      rnd(0.25, 0.6),
      5,
      0x6a645c,
      PAT.ROCK,
      { rx: PI, occ: 1 },
    );
  // the cut behind the arch is roofed over with fallen slabs, so from above it reads as a hole in the cliff
  sph(mx - 0.2, F + 6.7, mz - 1.9, 1.5, vary(0x7c756b, 0.05), PAT.ROCK, {
    det: 1,
    jit: 0.22,
    sx: 2.4,
    sy: 0.85,
    sz: 1.7,
    ry: 0.12,
    occ: 1,
  });
  sph(mx + 0.6, F + 8.3, mz - 3.9, 1.4, vary(0x81796e, 0.05), PAT.ROCK, {
    det: 1,
    jit: 0.25,
    sx: 2.1,
    sy: 1.0,
    sz: 1.3,
    ry: -0.2,
    occ: 1,
  });
  sph(mx - 2.6, F + 7.6, mz - 2.6, 1.2, vary(0x766f65, 0.05), PAT.ROCK, {
    det: 1,
    jit: 0.25,
    sx: 1.2,
    sy: 1.1,
    sz: 1.5,
    occ: 1,
  });
  sph(mx + 2.7, F + 7.3, mz - 1.4, 1.1, vary(0x857e74, 0.05), PAT.ROCK, {
    det: 1,
    jit: 0.25,
    sx: 1.2,
    sy: 1.0,
    sz: 1.4,
    occ: 1,
  });
  // bones, a smashed cart wheel, pumpkin rinds and some very large footprints
  bones(mx + 2.2, mz + 3.4, 6);
  bones(mx - 3.4, mz + 4.6, 4, 0.8);
  B.push(mx - 3.6, gy(mx - 3.6, mz + 2.2) + 0.55, mz + 2.2, 0.9, 0.35, 0);
  torus(0, 0, 0, 0.55, 0.05, 4, 14, WOOD.dark, PAT.PLANK, { arc: PI * 1.3 });
  for (let i = 0; i < 4; i++)
    box(0, 0, 0, 0.05, 0.05, 1.05, WOOD.mid, 0, { ry: i * 0.8 });
  B.pop();
  for (let i = 0; i < 6; i++) {
    const x = mx + rnd(-2, 2.5),
      z = mz + rnd(2, 5);
    sph(
      x,
      gy(x, z) + 0.04,
      z,
      rnd(0.08, 0.16),
      pick([0xd8661c, 0xe07a24]),
      PAT.NOISE,
      { det: 0, sy: 0.35, ry: rnd(0, 3), occ: 0 },
    );
  }
  for (let k = 0; k < 4; k++) {
    const side = k % 2 ? 1 : -1,
      x = mx + side * 0.7 + rnd(-0.1, 0.1),
      z = mz + 7.6 - k * 1.9,
      a = rnd(-0.15, 0.15);
    const y = gy(x, z) + 0.006;
    cyl(x, y, z, 0.34, 0.34, 0.01, 12, 0x6e6a3a, PAT.NOISE, {
      sz: 1.6,
      ry: a,
      occ: 0,
    });
    for (let t = 0; t < 3; t++)
      cyl(x + (t - 1) * 0.18, y, z - 0.7, 0.08, 0.08, 0.01, 8, 0x6e6a3a, 0, {
        occ: 0,
      });
  }
  // the villagers' warning sign
  {
    const x = mx + 4.4,
      z = mz + 4.6,
      y = gy(x, z);
    cyl(x, y, z, 0.07, 0.09, 2.3, 6, WOOD.dark, PAT.BARK);
    colCirc(x, z, 0.15, y - 0.3, y + 2.3);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.62, 0.06), [
      new THREE.MeshStandardMaterial({ color: 0x5a3e26, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0x5a3e26, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0x5a3e26, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0x5a3e26, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ map: signTexture(), roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0x5a3e26, roughness: 0.9 }),
    ]);
    sign.position.set(x, y + 1.75, z + 0.06);
    sign.rotation.set(-0.05, -0.55, 0.06);
    sign.castShadow = true;
    sign.receiveShadow = true;
    scene.add(sign);
  }
  // darkness at the back of the cut: a soft black curtain the eye reads as depth
  {
    const N = 64,
      cv = document.createElement("canvas");
    cv.width = N;
    cv.height = N;
    const g = cv.getContext("2d")!;
    const img = g.createImageData(N, N);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const u = (i + 0.5) / N,
          v = 1 - (j + 0.5) / N; // v: 0 at the bottom
        const a =
          sstep(0, 0.2, u) * sstep(0, 0.2, 1 - u) * sstep(0, 0.3, 1 - v);
        const o = (j * N + i) * 4;
        img.data[o] = 3;
        img.data[o + 1] = 2;
        img.data[o + 2] = 2;
        img.data[o + 3] = Math.round(255 * a);
      }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(5.0, 4.6),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        fog: true,
      }),
    );
    m.position.set(mx, F + 2.1, mz - 0.7);
    m.scale.set(1.05, 1.1, 1);
    m.renderOrder = 2;
    scene.add(m);
    UGP.curtain = m;
  }
  B.ground = -1;
}
