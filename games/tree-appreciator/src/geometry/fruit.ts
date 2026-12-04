import * as THREE from "three";
import type { Tree } from "../types.js";
import { lin } from "../util.js";
import { fruitDepthMaterial, fruitMaterial } from "./materials.js";

let appleShape: THREE.SphereGeometry | null = null;

/** A unit sphere pinched at the stem and dimpled at the base. */
function appleGeometry(): THREE.SphereGeometry {
  if (appleShape) return appleShape;
  const g = new THREE.SphereGeometry(1, 14, 10),
    p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    let y = p.getY(i) * 0.9;
    const rr = x * x + z * z;
    if (y > 0) y -= 0.28 * Math.exp(-rr * 7);
    else y += 0.12 * Math.exp(-rr * 9);
    p.setXYZ(i, x * 1.02, y, z * 1.02);
  }
  g.computeVertexNormals();
  return (appleShape = g);
}

/** One instanced mesh of the tree's fruit; null when it has none. */
export function buildFruitMesh(T: Tree): THREE.InstancedMesh | null {
  const fruit = T.fruits.filter((f) => !f.gone);
  if (!fruit.length) return null;
  const geo = appleGeometry().clone();
  const n = fruit.length,
    growTime = new Float32Array(n),
    fluff = new Float32Array(n * 3);
  const mesh = new THREE.InstancedMesh(geo, fruitMaterial(), n);
  const m = new THREE.Matrix4(),
    color = new THREE.Color();
  const palette = T.fruitPalette!;
  fruit.forEach((f, i) => {
    m.makeScale(f.s, f.s, f.s);
    m.setPosition(f.p);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(
      i,
      color.copy(lin(f.color || palette[f.ci % palette.length]!)),
    );
    growTime[i] = f.t;
    fluff[i * 3 + 1] = 1;
  });
  geo.setAttribute("aLeafT", new THREE.InstancedBufferAttribute(growTime, 1));
  geo.setAttribute("aFluff", new THREE.InstancedBufferAttribute(fluff, 3));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.customDepthMaterial = fruitDepthMaterial();
  return mesh;
}
