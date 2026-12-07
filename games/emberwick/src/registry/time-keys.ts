// ---- day / night: the clock and its keyframes -----------------------------------------------------
import * as THREE from "three";
import { clamp, lerp } from "../core/shared.js";
import type { ActorTimeKey } from "../systems/particles.js";

export const TIME = { h: 17.25, rate: 1 / 40, paused: false };

// The sky at set hours of the day; every value between two keys is a smoothstep blend.
// sun/si: sunlight colour and strength, sky/gnd/hi: hemisphere light, fog, top/hor: sky gradient,
// ex: exposure, n: how night it is (0 day, 1 night).
const NIGHT_KEY = {
  sun: 0x9db4ff,
  si: 0.95,
  sky: 0x34467a,
  gnd: 0x1c1a22,
  hi: 1.05,
  fog: 0x121a2c,
  top: 0x060b1c,
  hor: 0x1c2a4c,
  ex: 1.42,
  n: 1,
};
const TKEYS: ActorTimeKey[] = [
  { h: 0.0, ...NIGHT_KEY },
  {
    h: 5.0,
    sun: 0x9db4ff,
    si: 0.9,
    sky: 0x34467a,
    gnd: 0x1c1a22,
    hi: 1.05,
    fog: 0x161e34,
    top: 0x0a1226,
    hor: 0x2a3456,
    ex: 1.36,
    n: 1,
  },
  {
    h: 6.0,
    sun: 0xffa070,
    si: 1.2,
    sky: 0x9a98c8,
    gnd: 0x463830,
    hi: 1.0,
    fog: 0xc8a4a4,
    top: 0x4a5a9a,
    hor: 0xf0a888,
    ex: 1.12,
    n: 0.5,
  },
  {
    h: 7.5,
    sun: 0xffd8ac,
    si: 2.4,
    sky: 0xbfd2ee,
    gnd: 0x66553a,
    hi: 1.15,
    fog: 0xd8dce0,
    top: 0x6a98d8,
    hor: 0xe8d8c8,
    ex: 1.0,
    n: 0,
  },
  {
    h: 12.0,
    sun: 0xfff4e4,
    si: 3.0,
    sky: 0xc4daf2,
    gnd: 0x66553a,
    hi: 1.25,
    fog: 0xcfdbe6,
    top: 0x5a8fd6,
    hor: 0xcfe0ee,
    ex: 0.95,
    n: 0,
  },
  {
    h: 16.5,
    sun: 0xffc98a,
    si: 2.8,
    sky: 0xcad0e0,
    gnd: 0x705638,
    hi: 1.2,
    fog: 0xe6d0b4,
    top: 0x6a90cc,
    hor: 0xf2d6b0,
    ex: 1.0,
    n: 0,
  },
  {
    h: 18.2,
    sun: 0xff9050,
    si: 2.1,
    sky: 0xb0a0c8,
    gnd: 0x5a4030,
    hi: 1.1,
    fog: 0xd89a80,
    top: 0x4a5a9a,
    hor: 0xff9a70,
    ex: 1.1,
    n: 0.3,
  },
  {
    h: 19.3,
    sun: 0xb098e0,
    si: 0.9,
    sky: 0x58588a,
    gnd: 0x2a2026,
    hi: 0.95,
    fog: 0x3a3456,
    top: 0x1a2050,
    hor: 0x7a5a7a,
    ex: 1.3,
    n: 0.82,
  },
  { h: 21.0, ...NIGHT_KEY },
  { h: 24.0, ...NIGHT_KEY },
];

const TIME_COLOR_KEYS = ["sun", "sky", "gnd", "fog", "top", "hor"];
export const _c1 = new THREE.Color(),
  _c2 = new THREE.Color();

export function lerpKey(
  name: "sun" | "sky" | "gnd" | "fog" | "top" | "hor",
  h: number,
): THREE.Color;
export function lerpKey(
  name: "h" | "si" | "hi" | "ex" | "n",
  h: number,
): number;
export function lerpKey(
  name: keyof ActorTimeKey,
  h: number,
): number | THREE.Color {
  let i = 0;
  while (i < TKEYS.length - 2 && TKEYS[i + 1]!.h <= h) i++;
  const a = TKEYS[i]!,
    b = TKEYS[i + 1]!,
    t = clamp((h - a.h) / (b.h - a.h), 0, 1);
  const s = t * t * (3 - 2 * t);
  if (!TIME_COLOR_KEYS.includes(name)) return lerp(a[name], b[name], s);
  return _c1.set(a[name]).lerp(_c2.set(b[name]), s).clone();
}
