import * as THREE from "three";
import { V3 } from "../util.js";

/** Both twin views share one set of uniforms, so wind, growth and flutter match in both. */
export const TU = {
  uTime: { value: 0 },
  uGrow: { value: 0 },
  uWind: { value: 0.14 },
  uWindDir: { value: new THREE.Vector2(0.86, 0.5) },
  uTreeH: { value: 9 },
  uFlutter: { value: 0.05 },
  uSunDirV: { value: new V3(0, 1, 0) },
  uSunCol: { value: new THREE.Color(1, 1, 1) },
  uTransl: { value: 0.6 },
};

export type UniformName = keyof typeof TU;

export const WIND_UNIFORMS: readonly UniformName[] = [
  "uTime",
  "uGrow",
  "uWind",
  "uWindDir",
  "uTreeH",
  "uFlutter",
];

/** Links the named shared uniforms into a shader being compiled. */
export function useU(
  shader: { uniforms: Record<string, THREE.IUniform> },
  names: readonly UniformName[],
): void {
  for (const n of names) shader.uniforms[n] = TU[n];
}

/** The CPU twin of `windOffset` in the vertex shader. Keep the two in step. */
export function windOffsetJS(
  p: THREE.Vector3,
  out: THREE.Vector3,
): THREE.Vector3 {
  const t = TU.uTime.value,
    W = TU.uWind.value,
    d = TU.uWindDir.value;
  const h = Math.max(p.y, 0) / TU.uTreeH.value;
  const s =
    Math.sin(t * 0.9 + p.x * 0.35 + p.z * 0.2) * 0.65 +
    Math.sin(t * 1.73 + p.y * 0.5 + p.z * 0.3) * 0.35;
  const s2 = Math.sin(t * 1.27 + p.x * 0.21 - p.z * 0.33);
  const a = W * h * h * s,
    b = W * 0.35 * h * h * s2;
  return out.set(d.x * a - d.y * b, 0, d.y * a + d.x * b);
}
