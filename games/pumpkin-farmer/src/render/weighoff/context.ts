import * as THREE from "three";
import { pumpkinGeo } from "../kit.js";
import type { Kit } from "../types.js";

/** What every part of the view shares: the kit, the group everything hangs from, and the fruit's geometry. */
export interface WeighoffCtx {
  K: Kit;
  root: THREE.Group;
  fruitGeo: ReturnType<typeof pumpkinGeo>;
  stemGeo: THREE.CylinderGeometry;
}

/** One piece of the view. hide() runs outside its phases; dispose() frees what the root's tree does not hold. */
export interface Part {
  hide(): void;
  dispose?(): void;
  [own: string]: unknown;
}

export function createContext(K: Kit): WeighoffCtx {
  const root = new THREE.Group();
  root.name = "weighoff";
  K.scene.add(root);
  return {
    K,
    root,
    fruitGeo: pumpkinGeo({
      ribs: 10,
      ws: 40,
      hs: 18,
      squash: 0.66,
      groove: 0.07,
    }),
    stemGeo: new THREE.CylinderGeometry(0.16, 0.26, 0.5, 6),
  };
}
