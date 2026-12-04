import * as THREE from "three";
import type { Decor } from "../differences/types.js";
import { windOffsetJS } from "../geometry/uniforms.js";
import { UP, V3, clamp, easeOutBack } from "../util.js";
import * as animals from "./animals.js";
import * as growths from "./growths.js";
import * as traces from "./traces.js";

/* Small hand-built things on a tree: visitors (animals), human traces and
   growths. `makeDecor` builds one from its spec and `updateDecor` pops it in
   and sways it each frame. */

type Build = (spec: Decor) => THREE.Group;

const BUILDERS: Record<string, Build> = {
  ...animals,
  ...traces,
  ...growths,
};

interface DecorState {
  base: THREE.Vector3;
  popT: number;
  scale: number;
  sway: boolean;
  anim?: (t: number, root: THREE.Object3D) => void;
}

/* Orient a decor so +Z faces `out` and +Y follows `up` (orthogonalised). */
function orient(obj: THREE.Object3D, out: THREE.Vector3, up: THREE.Vector3) {
  const z = out.clone().normalize();
  const y = up.clone().addScaledVector(z, -z.dot(up)).normalize();
  if (y.lengthSq() < 1e-6) y.set(0, 1, 0);
  const x = new V3().crossVectors(y, z).normalize();
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

export function makeDecor(spec: Decor): THREE.Group {
  const build = BUILDERS[spec.type];
  if (!build) throw new Error(`no decor model for "${spec.type}"`);
  const inner = build(spec);
  const holder = new THREE.Group();
  holder.add(inner);
  if (spec.out) orient(holder, spec.out, spec.up ?? UP);
  const root = new THREE.Group();
  root.add(holder);
  const state: DecorState = {
    base: spec.pos.clone(),
    popT: spec.popT ?? 0.9,
    scale: spec.scale || 1,
    sway: spec.sway !== false,
    anim: inner.userData.anim,
  };
  root.userData = state;
  root.position.copy(spec.pos);
  root.scale.setScalar(0.0001);
  return root;
}

const windShift = new V3();

export function updateDecor(root: THREE.Object3D, time: number, grow: number) {
  const state = root.userData as DecorState;
  const k = clamp((grow - state.popT) / 0.08, 0, 1);
  root.scale.setScalar(
    Math.max(0.0001, (k < 1 ? easeOutBack(k) : 1) * state.scale),
  );
  if (state.sway) {
    windOffsetJS(state.base, windShift);
    root.position.copy(state.base).add(windShift);
  }
  state.anim?.(time, root);
}
