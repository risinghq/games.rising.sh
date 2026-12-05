// Materials. Plain colour materials made by C() / PC() are merged into ONE vertex-coloured mesh (flat or smooth) instead
// of one mesh per colour; special materials (emissive, textured, transparent, double-sided) still get a mesh each.
import * as THREE from "three";
import { fogPatch } from "../fog.js";

export const M = (
  color: number,
  opts: THREE.MeshStandardMaterialParameters = {},
) => {
  const m = new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: 0.9,
    metalness: 0,
    ...opts,
  });
  m.onBeforeCompile = fogPatch;
  return m;
};
export const PM = (
  hex: number,
  opts: THREE.MeshStandardMaterialParameters = {},
) => M(hex, { flatShading: false, roughness: 0.62, ...opts });
const matCache = new Map<number, THREE.MeshStandardMaterial>(),
  pmCache = new Map<number, THREE.MeshStandardMaterial>();
// Plain cached colours. userData.vc marks them as safe to bake into vertex colours when merged.
export const C = (hex: number) => {
  let m = matCache.get(hex);
  if (!m) {
    m = M(hex);
    m.userData.vc = "flat";
    matCache.set(hex, m);
  }
  return m;
};
export const PC = (hex: number) => {
  let m = pmCache.get(hex);
  if (!m) {
    m = PM(hex);
    m.userData.vc = "smooth";
    pmCache.set(hex, m);
  }
  return m;
};
// the shared vertex-coloured twins every merge bakes into
export const VC = M(0xffffff, { vertexColors: true });
export const VCS = PM(0xffffff, { vertexColors: true });
export const VC_MAT = { flat: VC, smooth: VCS } as const;
