import * as THREE from "three";
import { V3 } from "../shared.js";
import type { Batch, Chunked } from "./batches.js";

export type CoreEmitTarget = Batch | Chunked;
export type CoreEmitRecord = [batch: Batch, firstVertex: number, count: number];

interface CoreUnderData {
  fy: number;
  ax: number;
  az: number;
  nx: number;
  nz: number;
  k: number;
}

interface CoreBuilder {
  tgt: CoreEmitTarget | null;
  m: THREE.Matrix4;
  st: THREE.Matrix4[];
  occ: number;
  sway: number;
  em: number;
  ground: number;
  ud: CoreUnderData;
  _e: THREE.Euler;
  _q: THREE.Quaternion;
  _t: THREE.Matrix4;
  _p: THREE.Vector3;
  _s: THREE.Vector3;
  to(target: CoreEmitTarget | null): CoreBuilder;
  reset(matrix?: THREE.Matrix4): CoreBuilder;
  push(
    x?: number,
    y?: number,
    z?: number,
    ry?: number,
    rx?: number,
    rz?: number,
    scale?: number,
  ): CoreBuilder;
  pop(): CoreBuilder;
  wp(x: number, y: number, z: number): THREE.Vector3;
  wdir(x: number, y: number, z: number): THREE.Vector3;
}

export const UD0: CoreUnderData = { fy: 0, ax: 0, az: 0, nx: 0, nz: 0, k: 0 };

export const B: CoreBuilder = {
  tgt: null,
  m: new THREE.Matrix4(),
  st: [],
  occ: 1,
  sway: 0,
  em: 0,
  ground: -1,
  ud: UD0,
  _e: new THREE.Euler(),
  _q: new THREE.Quaternion(),
  _t: new THREE.Matrix4(),
  _p: new V3(),
  _s: new V3(1, 1, 1),

  to(target) {
    this.tgt = target;
    return this;
  },

  reset(matrix) {
    this.m.identity();
    if (matrix) this.m.copy(matrix);
    this.st.length = 0;
    return this;
  },

  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, scale = 1) {
    this.st.push(this.m.clone());
    this._e.set(rx, ry, rz, "YXZ");
    this._q.setFromEuler(this._e);
    this._p.set(x, y, z);
    this._s.set(scale, scale, scale);
    this._t.compose(this._p, this._q, this._s);
    this.m.multiply(this._t);
    return this;
  },

  pop() {
    const matrix = this.st.pop();
    if (!matrix) throw new Error("B.pop() without a matching B.push()");
    this.m.copy(matrix);
    return this;
  },

  wp(x, y, z) {
    return new V3(x, y, z).applyMatrix4(this.m);
  },

  wdir(x, y, z) {
    return new V3(x, y, z).transformDirection(this.m);
  },
};
