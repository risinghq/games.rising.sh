import * as THREE from "three";
import { PI, clamp, lerp, rng, M, C, PM, part, ICO0, dummy } from "../kit.js";
import type { GiantPlant } from "../../sim/state.js";
import type { WeighoffCtx } from "./context.js";
import {
  COLORS,
  COLORS_BY_KEY,
  SHAPES,
  SHAPES_BY_KEY,
  sizeOf,
} from "./constants.js";

/** A giant on display: a tiltable body, a stem, the scars its year earned and, optionally, a mustache. */
export interface Fruit {
  g: THREE.Group;
  tilt: THREE.Group;
  body: THREE.Group;
  mat: THREE.MeshStandardMaterial;
  stache: THREE.Mesh;
  scars: THREE.InstancedMesh;
  x: number;
  y: number;
  z: number;
  size: number;
  shake: number;
  /** Null until the fruit is first placed, so it appears where it belongs instead of gliding in from the origin. */
  place: number | null;
}

export type FruitFactory = ReturnType<typeof createFruitFactory>;

export function createFruitFactory({ root, fruitGeo, stemGeo }: WeighoffCtx) {
  const r = rng(7700);

  const scatterScars = (
    color: number,
    n: number,
    sx: number,
    sy: number,
    parent: THREE.Object3D,
  ) => {
    const im = new THREE.InstancedMesh(ICO0, M(color), n);
    for (let i = 0; i < n; i++) {
      const a = r.rr(-1.0, 1.0) + (i % 2 ? 0.5 : -0.3),
        y = r.rr(0.3, 0.85),
        rad = Math.sqrt(Math.max(0, 1 - ((y - 0.56) / 0.66) ** 2)) * 0.98;
      dummy.position.set(Math.sin(a) * rad, y, Math.cos(a) * rad);
      dummy.rotation.set(r.rand(), a, r.rand());
      dummy.scale.set(sx, sy, sx * 0.6);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.count = 0;
    im.castShadow = false;
    parent.add(im);
    return im;
  };

  function make(mat?: THREE.MeshStandardMaterial): Fruit {
    const g = new THREE.Group();
    g.visible = false;
    root.add(g);
    const tilt = new THREE.Group();
    g.add(tilt);
    const body = new THREE.Group();
    tilt.add(body);
    mat ||= PM(COLORS.O, { roughness: 0.7 });
    part(fruitGeo, mat, [0, 0, 0], [1, 1, 1], [0, 0, 0], body);
    part(
      stemGeo,
      C(0x6e6a3e),
      [0.04, fruitGeo.userData.top + 0.03, -0.02],
      [0.42, 0.42, 0.42],
      [0.35, 0, -0.2],
      body,
    );
    const stache = part(
      new THREE.TorusGeometry(0.16, 0.05, 4, 10, PI),
      M(0x1d1a18),
      [0, 0.66, 0.99],
      [1.6, 1, 1],
      [0, 0, PI],
      body,
    );
    stache.visible = false;
    return {
      g,
      tilt,
      body,
      mat,
      stache,
      scars: scatterScars(0x5b3d26, 10, 0.1, 0.022, body),
      x: 0,
      y: 0,
      z: 0,
      size: 0,
      shake: 0,
      place: null,
    };
  }

  /** Sizes, colours and scars a fruit from a plant's published fields. */
  function dress(F: Fruit, p: GiantPlant | null, est: number | null) {
    if (!p) return;
    const [sxz, sy] = SHAPES_BY_KEY[p.shape] ?? SHAPES.round,
      s = sizeOf(est);
    F.size = F.size ? lerp(F.size, s, 0.2) : s;
    F.body.scale.set(F.size * sxz, F.size * sy, F.size * sxz);
    F.mat.color.setHex(COLORS_BY_KEY[p.color] ?? COLORS.O);
    const sb = p.scarsBy || {};
    F.scars.count = clamp(
      (sb.crack || 0) + (sb.heist || 0) + (sb.scuff || 0) + (sb.sunscald || 0),
      0,
      10,
    );
    F.stache.visible = !!p.mustache;
  }

  return { make, dress };
}
