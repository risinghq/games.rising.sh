import * as THREE from "three";
import { worldMatCompile } from "./shader-injection.js";

interface CoreWorldMatOpts {
  rough?: number;
  metal?: number;
  transparent?: boolean;
  opacity?: number;
  depthWrite?: boolean;
  ug?: boolean;
  side?: THREE.Side;
  layer?: number;
}
interface CoreWorldMatData {
  layer: { value: number };
  ug: boolean;
  baseOpacity: number;
  baseTransparent: boolean;
}
export type CoreWorldMaterial = THREE.MeshStandardMaterial & {
  userData: CoreWorldMatData;
};

export function worldMat(o: CoreWorldMatOpts = {}): CoreWorldMaterial {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: o.rough ?? 0.86,
    metalness: o.metal ?? 0,
    transparent: !!o.transparent,
    opacity: o.opacity ?? 1,
    depthWrite: o.depthWrite ?? true,
    side: o.ug ? THREE.DoubleSide : (o.side ?? THREE.FrontSide),
  });
  const userData: CoreWorldMatData = {
    layer: { value: o.layer ?? (o.ug ? 0 : 1) }, // 1: surface (sliced away when underground)
    ug: !!o.ug,
    baseOpacity: mat.opacity,
    baseTransparent: mat.transparent,
  };
  const m: CoreWorldMaterial = Object.assign(mat, { userData });
  m.shadowSide = THREE.DoubleSide;
  m.onBeforeCompile = (sh) => worldMatCompile(sh, m);
  m.customProgramCacheKey = () =>
    o.ug ? "emberwick-ug-2" : "emberwick-world-2";
  return m;
}
