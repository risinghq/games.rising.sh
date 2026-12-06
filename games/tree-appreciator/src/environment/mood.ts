import { MOODS, SEASONS, type Mood, type Particles } from "../data/index.js";
import type { Season } from "../types.js";
import { DEG, V3, easeInOut, lerp, lin } from "../util.js";
import type * as THREE from "three";

/** How far the ground colour is pulled toward the fog colour when a mood sets none. */
const DEFAULT_GROUND_FOG = 0.06;

export const groundFogOf = (mood: Mood): number =>
  mood.groundFog ?? DEFAULT_GROUND_FOG;

/** Every number a mood and season set on the scene, in linear colour. */
export interface MoodValues {
  top: THREE.Color;
  mid: THREE.Color;
  hor: THREE.Color;
  bot: THREE.Color;
  cloud: THREE.Color;
  clouds: number;
  sunCol: THREE.Color;
  sunInt: number;
  sunDir: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiInt: number;
  fog: THREE.Color;
  fogNear: number;
  fogFar: number;
  ground: THREE.Color;
  exposure: number;
  transl: number;
  stars: number;
  moon: number;
  glow: number;
  hill: THREE.Color;
}

export function moodValues(key: string, season: Season): MoodValues {
  const M = MOODS[key]!,
    S = SEASONS[season];
  const sunDir = new V3(
    Math.sin(M.sun.az * DEG) * Math.cos(M.sun.elev * DEG),
    Math.sin(M.sun.elev * DEG),
    Math.cos(M.sun.az * DEG) * Math.cos(M.sun.elev * DEG),
  ).normalize();
  return {
    top: lin(M.sky.top),
    mid: lin(M.sky.mid),
    hor: lin(M.sky.hor),
    bot: lin(M.sky.bot),
    cloud: lin(M.cloud),
    clouds: M.clouds,
    sunCol: lin(M.sun.color),
    sunInt: M.sun.int,
    sunDir,
    hemiSky: lin(M.hemi.sky),
    hemiGround: lin(M.hemi.ground),
    hemiInt: M.hemi.int,
    fog: lin(M.fog.color),
    fogNear: M.fog.near,
    fogFar: M.fog.far,
    ground: lin(S.ground).lerp(lin(M.fog.color), groundFogOf(M)),
    exposure: M.exposure,
    transl: M.translucency,
    stars: M.stars || 0,
    moon: M.moon ? 1 : 0,
    glow: M.moon ? 0.25 : 1,
    hill: lin(S.ground).multiplyScalar(0.55).lerp(lin(M.sky.hor), 0.2),
  };
}

function blend(a: MoodValues, b: MoodValues, k: number): MoodValues {
  const color = (x: THREE.Color, y: THREE.Color) => x.clone().lerp(y, k);
  return {
    top: color(a.top, b.top),
    mid: color(a.mid, b.mid),
    hor: color(a.hor, b.hor),
    bot: color(a.bot, b.bot),
    cloud: color(a.cloud, b.cloud),
    clouds: lerp(a.clouds, b.clouds, k),
    sunCol: color(a.sunCol, b.sunCol),
    sunInt: lerp(a.sunInt, b.sunInt, k),
    sunDir: a.sunDir.clone().lerp(b.sunDir, k).normalize(),
    hemiSky: color(a.hemiSky, b.hemiSky),
    hemiGround: color(a.hemiGround, b.hemiGround),
    hemiInt: lerp(a.hemiInt, b.hemiInt, k),
    fog: color(a.fog, b.fog),
    fogNear: lerp(a.fogNear, b.fogNear, k),
    fogFar: lerp(a.fogFar, b.fogFar, k),
    ground: color(a.ground, b.ground),
    exposure: lerp(a.exposure, b.exposure, k),
    transl: lerp(a.transl, b.transl, k),
    stars: lerp(a.stars, b.stars, k),
    moon: lerp(a.moon, b.moon, k),
    glow: lerp(a.glow, b.glow, k),
    hill: color(a.hill, b.hill),
  };
}

const FADE_SECONDS = 2.2;

/** The scene's current look, easing toward a new mood once one is set. */
export class MoodFade {
  current: MoodValues;
  private from: MoodValues | null = null;
  private to: MoodValues | null = null;
  private progress = 1;
  private started = false;

  constructor(initial: MoodValues) {
    this.current = initial;
  }

  /** Jump to `target`, or fade to it from what is showing. The first mood always jumps. */
  set(target: MoodValues, instant: boolean): void {
    if (instant || !this.started) {
      this.started = true;
      this.current = target;
      this.from = null;
      this.progress = 1;
      return;
    }
    this.from = blend(this.current, this.current, 0);
    this.to = target;
    this.progress = 0;
  }

  advance(dt: number): void {
    if (this.progress >= 1 || !this.from || !this.to) return;
    this.progress = Math.min(1, this.progress + dt / FADE_SECONDS);
    this.current = blend(this.from, this.to, easeInOut(this.progress));
  }
}

/** The ambient particles a mood and season ask for, or none. */
export function particlesFor(key: string, season: Season): Particles | null {
  const M = MOODS[key]!;
  if (season === "winter") return "snow";
  if (key === "night") return "fireflies";
  if (season === "autumn") return "leaves";
  if (M.particles === "motes") return "motes";
  if (key === "noon" && season !== "spring") return null;
  return SEASONS[season].particles;
}
