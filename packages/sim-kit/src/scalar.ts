/** Small scalar helpers every game uses. Pure and deterministic. */

export const clamp = (value: number, min: number, max: number): number =>
  value < min ? min : value > max ? max : value;

export const lerp = (from: number, to: number, t: number): number =>
  from + (to - from) * t;

/** 0 at `edge0`, 1 at `edge1`, an S-curve between. */
export const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};
