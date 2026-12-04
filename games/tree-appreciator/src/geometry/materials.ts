import * as THREE from "three";
import { texBark } from "../textures/bark.js";
import { patchBark, patchLeaf } from "./shaders.js";

/** Every material is built once and shared: the twin views and every tree reuse it. */
export const MATS: Record<string, THREE.Material> = {};

function cached<M extends THREE.Material>(key: string, make: () => M): M {
  return (MATS[key] ??= make()) as M;
}

const depthMaterial = (params: THREE.MeshDepthMaterialParameters = {}) =>
  new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    ...params,
  });

export function barkMaterial(texKey: string): THREE.MeshStandardMaterial {
  return cached("bark:" + texKey, () => {
    const tex = texBark(texKey);
    return patchBark(
      new THREE.MeshStandardMaterial({
        map: tex,
        bumpMap: tex,
        bumpScale: 0.9,
        vertexColors: true,
        roughness: 0.93,
        metalness: 0,
      }),
      "ta-bark-v1",
    );
  });
}

export function barkDepthMaterial(): THREE.MeshDepthMaterial {
  return cached("barkDepth", () =>
    patchBark(depthMaterial(), "ta-bark-depth-v1"),
  );
}

export function leafMaterial(
  tex: THREE.Texture,
  key: string,
  glow?: number,
): THREE.MeshStandardMaterial {
  return cached("leaf:" + key, () => {
    const m = new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0,
    });
    if (glow) {
      m.emissiveMap = tex;
      m.emissive = new THREE.Color(glow, glow, glow);
    }
    m.alphaToCoverage = true;
    return patchLeaf(m, "ta-leaf-v1", { depth: false });
  });
}

export function leafDepthMaterial(
  tex: THREE.Texture,
  key: string,
): THREE.MeshDepthMaterial {
  return cached("leafD:" + key, () =>
    patchLeaf(
      depthMaterial({ map: tex, alphaTest: 0.42 }),
      "ta-leaf-depth-v1",
      {
        depth: true,
      },
    ),
  );
}

export function fruitMaterial(): THREE.MeshStandardMaterial {
  return cached("fruit", () =>
    patchLeaf(
      new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.0 }),
      "ta-fruit-v1",
      { depth: false, keepNormals: true },
    ),
  );
}

export function fruitDepthMaterial(): THREE.MeshDepthMaterial {
  return cached("fruitD", () =>
    patchLeaf(depthMaterial(), "ta-leaf-depth-v1", { depth: true }),
  );
}
