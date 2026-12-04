import * as THREE from "three";
import type { Leaf, Tree } from "../types.js";
import { UP, V3 } from "../util.js";
import { leafDepthMaterial, leafMaterial } from "./materials.js";

const X_AXIS = new V3(1, 0, 0);

/** Writes a leaf's colour into `out`. `facing` is the card's normal. */
export type LeafColor = (
  leaf: Leaf,
  out: THREE.Color,
  facing: THREE.Vector3,
) => THREE.Color;

export interface LeafLook {
  tex: THREE.Texture;
  /** Names the shared material, so equal looks share one. */
  key: string;
  color: LeafColor;
  aspect: number;
  scale: number;
  glow?: number;
}

export function leafPaletteFor(T: Tree): readonly string[] {
  const P = T.spec.palette;
  return (
    P[T.season] || P.evergreen || P.summer || P.dry || Object.values(P)[0]!
  );
}

/** One instanced mesh of leaf cards; null when there are none. */
export function buildLeafMesh(
  leaves: readonly Leaf[],
  look: LeafLook,
): THREE.InstancedMesh | null {
  const n = leaves.length;
  if (!n) return null;
  const geo = new THREE.PlaneGeometry(look.aspect, 1);
  geo.translate(0, 0.5, 0);
  const growTime = new Float32Array(n),
    fluff = new Float32Array(n * 3);
  const mesh = new THREE.InstancedMesh(
    geo,
    leafMaterial(look.tex, look.key, look.glow),
    n,
  );
  const m = new THREE.Matrix4(),
    X = new V3(),
    Y = new V3(),
    Z = new V3(),
    color = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const l = leaves[i]!;
    Y.copy(l.up).normalize();
    if (l.flat) {
      X.set(-Y.z, 0, Y.x);
      if (X.lengthSq() < 1e-4) X.set(1, 0, 0);
      X.normalize();
    } else {
      X.crossVectors(Math.abs(Y.y) < 0.95 ? UP : X_AXIS, Y).normalize();
    }
    Z.crossVectors(X, Y).normalize();
    const cos = Math.cos(l.spin),
      sin = Math.sin(l.spin);
    const spun = X.clone()
      .multiplyScalar(cos)
      .addScaledVector(Z, sin)
      .normalize();
    Z.crossVectors(spun, Y).normalize();
    const s = l.s * look.scale;
    m.makeBasis(
      spun.multiplyScalar(s),
      Y.clone().multiplyScalar(s),
      Z.multiplyScalar(s),
    );
    m.setPosition(l.p);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, look.color(l, color, Z));
    growTime[i] = l.lt;
    l.fluff.toArray(fluff, i * 3);
  }
  geo.setAttribute("aLeafT", new THREE.InstancedBufferAttribute(growTime, 1));
  geo.setAttribute("aFluff", new THREE.InstancedBufferAttribute(fluff, 3));
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.customDepthMaterial = leafDepthMaterial(look.tex, look.key);
  return mesh;
}
