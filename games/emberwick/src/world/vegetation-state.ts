import * as THREE from "three";
import { recordEmits } from "../core/geometry/emission.js";
import { PHYS } from "../core/physics.js";
import type { GeomBaseVeg } from "./types.js";
import { CANOPIES } from "../registry/scene.js";

// ---- vegetation ---------------------------------------------------------------
// Every tree, bush and rock of the base world is remembered (where its triangles went, its collider,
// its falling-leaf canopy) so a custom area can clear the ground it is built on.
export const BASEVEG: GeomBaseVeg[] = [];
export function trackVeg(x: number, z: number, r: number, fn: () => void) {
  const c0 = PHYS.cols.length,
    k0 = CANOPIES.length;
  const recs = recordEmits(fn);
  BASEVEG.push({
    x,
    z,
    r,
    recs,
    cols: PHYS.cols.slice(c0),
    canopies: CANOPIES.slice(k0),
    hid: 0,
  });
}
const _vegM = new THREE.Matrix4(),
  _vegZ = new THREE.Matrix4().makeScale(0, 0, 0);
export function vegShow(v: GeomBaseVeg, on: boolean) {
  if (on ? --v.hid > 0 : v.hid++ > 0) return; // reference counted: several clearings can overlap
  for (const c of v.cols) c.off = !on;
  for (const k of v.canopies) {
    const i = CANOPIES.indexOf(k);
    if (on && i < 0) CANOPIES.push(k);
    if (!on && i >= 0) CANOPIES.splice(i, 1);
  }
  if (v.inst) {
    // an instanced plant
    const { mesh, i } = v.inst;
    if (!mesh) return;
    if (!on) {
      mesh.getMatrixAt(i, _vegM);
      v.saved = _vegM.clone();
      mesh.setMatrixAt(i, _vegZ);
    } else if (v.saved instanceof THREE.Matrix4) mesh.setMatrixAt(i, v.saved);
    mesh.instanceMatrix.needsUpdate = true;
    return;
  }
  for (const [b, start, n] of v.recs) {
    const m = b.mesh;
    if (!m) continue;
    const pa = m.geometry.getAttribute("position"),
      arr = pa.array,
      o = start * 3;
    if (!on) {
      (v.saved instanceof Map ? v.saved : (v.saved = new Map())).set(
        b,
        arr.slice(o, o + n * 3),
      );
      for (let k = 1; k < n; k++) {
        arr[o + k * 3] = arr[o]!;
        arr[o + k * 3 + 1] = arr[o + 1]!;
        arr[o + k * 3 + 2] = arr[o + 2]!;
      }
    } else {
      const sv = v.saved instanceof Map ? v.saved.get(b) : undefined;
      if (sv) arr.set(sv, o);
    }
    pa.needsUpdate = true;
  }
}
export const AUTUMN = [0xd4752a, 0xc8462a, 0xe0a33a, 0xb85a26, 0xd9902e];
export const GREENS = [0x4f7f33, 0x5f8c38, 0x3f6e2e, 0x6b8f3a];
