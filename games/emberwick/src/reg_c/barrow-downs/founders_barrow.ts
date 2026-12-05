import * as THREE from "three";
import { PI, rnd, sstep, vary } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern_ids_uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { sph } from "../../core/geometry/primitives.js";
import { addCircW } from "../../core/physics.js";
import { NO_GRASS, scene } from "../../world/scene.js";
import { OUT } from "../../core/geometry/batches.js";
import { SITES } from "../../reg_b/region-types-paths.js";
import { standingStone } from "../../reg_b/region-setpieces.js";
import { FAR_KEEP } from "../../reg_b/southfields/far_placement.js";

const BARROW_CURTAIN_TEXTURE_SIZE = 32;
const KERBSTONE_COUNT = 9;
const KERBSTONE_RING_RADIUS = 12.4;

// The founders' barrow: a passage of standing stones into the mound's eastern side.
export function buildFoundersBarrow() {
  const door = SITES.barrowDoor,
    mound = SITES.barrowMound;
  B.reset();
  B.to(OUT);
  B.occ = 1;
  buildBarrowPassage(door.x, door.z, door.y);
  buildKerbstones(mound.x, mound.z);
  hangBarrowCurtain(door.x - 1.3, door.y + 1.05, door.z);
  NO_GRASS.push({ x: door.x, z: door.z, r: 2.5 });
  FAR_KEEP.push({ x: mound.x, z: mound.z, r: 12 });
}

function buildBarrowPassage(bx: number, bz: number, y: number) {
  for (const side of [-1, 1]) {
    sph(
      bx + 0.2,
      y + 1.0,
      bz + side * 1.55,
      0.6,
      vary(0x8a887e, 0.06),
      PAT.ROCK,
      {
        det: 1,
        jit: 0.15,
        sx: 0.8,
        sy: 2.0,
        sz: 0.55,
        occ: 1,
      },
    );
    addCircW(bx + 0.2, bz + side * 1.55, 0.5, y - 1, y + 3);
    for (let i = 1; i < 4; i++)
      sph(
        bx - i * 1.1,
        y + 0.6 + i * 0.25,
        bz + side * 1.7,
        0.5,
        vary(0x7f7d74, 0.06),
        PAT.ROCK,
        {
          det: 1,
          jit: 0.2,
          sy: 1.2,
          occ: 1,
        },
      );
  }
  sph(bx + 0.1, y + 2.35, bz, 0.6, 0x8e8c82, PAT.ROCK, {
    det: 1,
    jit: 0.12,
    sx: 1.0,
    sy: 0.38,
    sz: 3.2,
    occ: 1,
  });
}

function buildKerbstones(moundX: number, moundZ: number) {
  for (let i = 0; i < KERBSTONE_COUNT; i++) {
    const a = PI / 2 + (i - 4) * 0.17,
      r = KERBSTONE_RING_RADIUS;
    standingStone(
      moundX + Math.cos(a) * r * 0.85,
      moundZ + Math.sin(a) * r,
      rnd(0.7, 1.1),
      {
        w: 0.6,
      },
    );
  }
}

// A near-black alpha gradient: opaque at the doorway's centre, fading at the sides and top.
function darkCurtainTexture(): THREE.CanvasTexture {
  const size = BARROW_CURTAIN_TEXTURE_SIZE;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!,
    img = g.createImageData(size, size);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const u = (i + 0.5) / size,
        v = 1 - (j + 0.5) / size;
      const alpha =
        sstep(0, 0.25, u) * sstep(0, 0.25, 1 - u) * sstep(0, 0.3, 1 - v);
      const o = (j * size + i) * 4;
      img.data[o] = 3;
      img.data[o + 1] = 2;
      img.data[o + 2] = 2;
      img.data[o + 3] = 255 * alpha;
    }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function hangBarrowCurtain(x: number, y: number, z: number) {
  const curtain = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 2.6),
    new THREE.MeshBasicMaterial({
      map: darkCurtainTexture(),
      transparent: true,
      depthWrite: false,
      fog: true,
    }),
  );
  curtain.position.set(x, y, z);
  curtain.rotation.y = PI / 2;
  curtain.renderOrder = 2;
  scene.add(curtain);
  SITES.barrowCurtain = curtain;
}
