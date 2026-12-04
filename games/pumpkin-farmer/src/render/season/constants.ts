// What the season view's parts share: the sea's surface, variety paint and heading easing.
import { T } from '../../sim/tuning.js';

export const WATER = -0.88;                       // the sea's surface (world.js)
export const VCOL: Record<string, number> = { classic: 0xe0843a, mini: 0xeaa04a, white: 0xebe4d2, warty: 0xc8a24c, cinderella: 0xc4532a, blue: 0x93a7a6 };
export const TPS = T.calendar.weekend.ticksPerSecond;

/** Eases heading `a` toward `b` by the share `k` along the shorter way round. */
export const turn = (a: number, b: number, k: number) => {
  let d = b - a;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return a + d * k;
};
