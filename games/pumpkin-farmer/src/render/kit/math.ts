// Clamp, lerp and easing, the walking gait, and the cosmetic seeded random.
import * as THREE from "three";

export const PI = Math.PI;
export const clamp = THREE.MathUtils.clamp,
  lerp = THREE.MathUtils.lerp,
  smooth = THREE.MathUtils.smoothstep;
export const ease = (k: number) =>
  k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
export const damp = (rdt: number, rate: number) => 1 - Math.exp(-rdt * rate); // frame-rate independent lerp factor

// A gait that keeps the feet on the ground: legs of length L swinging +-A cover 2 L sin(A) of ground a step. Past a
// walk the swing widens and a little flight stretches each stride, so a sprint reads as running, not as a blur of legs
// or a skate. run: 0 walk .. 1 full run, from `from` to `to` leg-lengths a second. Returns the swing, the run share and
// the phase rate (radians a second, pi a step).
export function gait(
  speed: number,
  L: number,
  walkA = 0.7,
  runA = 1.05,
  from = 7,
  to = 11,
) {
  const run = clamp((speed / L - from) / (to - from), 0, 1),
    A = walkA + (runA - walkA) * run;
  const step = 2 * L * Math.sin(A) * (1 + 0.8 * run);
  return { A, run, rate: speed > 1e-3 ? (Math.PI * speed) / step : 0 };
}

// Cosmetic seeded random (the prototype's Park-Miller). Each builder takes its own stream so that
// editing one part of the diorama never reshuffles the layout of every other part.
export function rng(seed = 11) {
  let s = seed % 2147483647 || 11;
  const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return {
    rand,
    rr: (a: number, b: number) => a + (b - a) * rand(),
    pick: <T>(arr: readonly T[]): T => {
      const v = arr[(rand() * arr.length) | 0];
      if (v === undefined) throw new Error("rng.pick: empty list");
      return v;
    },
  };
}
