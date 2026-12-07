// ---- day / night: sun, sky, fog and exposure at the current hour ----------------------------------
import type * as THREE from "three";
import { PI, V3, dampf, lerp } from "../../core/shared.js";
import { SU } from "../../core/materials/pattern-ids-uniforms.js";
import { SCENE_FOG, renderer } from "../../registry/scene.js";
import { hemi, skyU, sun } from "../../world/sky.js";
import { waterU } from "../../world/water.js";
import { UG, UGL } from "../../under/state.js";
import { NIGHT, setNIGHT } from "./light-pool.js";
import { TIME, lerpKey } from "../../registry/time-keys.js";
import { CUT } from "../cutaway.js";
import { EDITOR } from "../../registry/editor.js";

const DAY_START_HOUR = 5.6,
  DAY_END_HOUR = 18.9,
  DAY_HOURS = 13.3,
  NIGHT_HOURS = 10.7,
  SUN_MIN_HEIGHT = 0.16,
  MOON_MIN_HEIGHT = 0.25,
  INTERIOR_EXPOSURE_RATE = 2.5,
  INTERIOR_EXPOSURE_GAIN = 0.28,
  INTERIOR_EXPOSURE_NIGHT_LOSS = 0.12,
  INTERIOR_HEMI_GAIN = 0.25,
  WATER_SKY_BLEND = 0.4,
  WATER_SKY_NIGHT_DIM = 0.6,
  FOG_NEAR_SURFACE = 55,
  FOG_FAR_SURFACE = 150,
  EDITOR_HAZE_FREE_DISTANCE = 25,
  EDITOR_HAZE_PUSH = 1.3,
  UNDERGROUND_VISIBLE_AT = 0.001;

export const SUNDIR: THREE.Vector3 = new V3();
const INTERIOR_EX = { v: 0 };

// Angle along the sun's arc: 0 at sunrise, PI at sunset.
function sunArc(h: number): number {
  return ((h - DAY_START_HOUR) / DAY_HOURS) * PI;
}

// Angle along the moon's arc, which crosses the hours past midnight too.
function moonArc(h: number): number {
  const sinceNoon = h < 12 ? h + 24 : h;
  return ((sinceNoon - DAY_END_HOUR) / NIGHT_HOURS) * PI;
}

// The light's direction: the sun by day, the moon by night.
function setLightDirection(h: number) {
  if (h >= DAY_START_HOUR && h <= DAY_END_HOUR) {
    const th = sunArc(h);
    SUNDIR.set(
      Math.cos(th),
      Math.max(SUN_MIN_HEIGHT, Math.sin(th) * 0.95),
      Math.sin(th) * 0.5 + 0.2,
    );
  } else {
    const th = moonArc(h);
    SUNDIR.set(
      -Math.cos(th) * 0.8,
      Math.max(MOON_MIN_HEIGHT, Math.sin(th) * 0.9),
      0.35,
    );
  }
  SUNDIR.normalize();
}

function applySkyColors(h: number) {
  sun.color.copy(lerpKey("sun", h));
  sun.intensity = lerpKey("si", h);
  hemi.color.copy(lerpKey("sky", h));
  hemi.groundColor.copy(lerpKey("gnd", h));
  hemi.intensity = lerpKey("hi", h);
  SCENE_FOG.color.copy(lerpKey("fog", h));
  renderer.setClearColor(SCENE_FOG.color);
  skyU.uTop.value.copy(lerpKey("top", h));
  skyU.uHor.value.copy(lerpKey("hor", h));
  skyU.uBot.value.copy(SCENE_FOG.color);
}

// The sky shader draws the sun and moon itself, so they get their own unclamped directions.
function applySkyBodies(h: number) {
  const sth = sunArc(h);
  skyU.uSunDir.value
    .set(Math.cos(sth), Math.sin(sth) * 0.95, Math.sin(sth) * 0.5 + 0.2)
    .normalize();
  skyU.uSunCol.value.copy(sun.color);
  const mth = moonArc(h);
  skyU.uMoonDir.value
    .set(-Math.cos(mth) * 0.8, Math.sin(mth) * 0.9, 0.35)
    .normalize();
}

// Indoors the camera sees a cut-away room, so the exposure and hemisphere light lift a little.
function applyInteriorLift(dt: number, h: number) {
  const inside = CUT.enabled && CUT.b && !UG.zone ? 1 : 0;
  INTERIOR_EX.v = dampf(INTERIOR_EX.v, inside, INTERIOR_EXPOSURE_RATE, dt);
  renderer.toneMappingExposure =
    lerpKey("ex", h) *
    (1 +
      INTERIOR_EX.v *
        (INTERIOR_EXPOSURE_GAIN - NIGHT * INTERIOR_EXPOSURE_NIGHT_LOSS));
  hemi.intensity *= 1 + INTERIOR_EX.v * INTERIOR_HEMI_GAIN;
}

// Underground: the sun goes out, the fog closes in warm and dark. Going down the dark arrives
// with the slice; coming back up the sky fades in as the world rebuilds.
function applyUndergroundDark() {
  const k = UG.k,
    kb = UG.dir > 0 ? 1 : k;
  // The editor's camera can stand far back: push the haze back with it.
  const haze = EDITOR.active
    ? Math.max(0, EDITOR.cameraDistance - EDITOR_HAZE_FREE_DISTANCE) *
      EDITOR_HAZE_PUSH
    : 0;
  SCENE_FOG.near = lerp(FOG_NEAR_SURFACE, UGL.near, k) + haze;
  SCENE_FOG.far = lerp(FOG_FAR_SURFACE, UGL.far, k) + haze;
  if (kb <= UNDERGROUND_VISIBLE_AT) return;
  sun.intensity *= 1 - k;
  hemi.color.lerp(UGL.sky, k);
  hemi.groundColor.lerp(UGL.gnd, k);
  hemi.intensity = lerp(hemi.intensity, UGL.hi, k);
  SCENE_FOG.color.lerp(UGL.fog, kb);
  renderer.setClearColor(SCENE_FOG.color);
  skyU.uTop.value.lerp(UGL.fog, kb);
  skyU.uHor.value.lerp(UGL.fog, kb);
  skyU.uBot.value.copy(SCENE_FOG.color);
  renderer.toneMappingExposure = lerp(renderer.toneMappingExposure, UGL.ex, k);
}

export function applyTime(dt: number) {
  const h = TIME.h;
  setNIGHT(lerpKey("n", h));
  SU.uNight.value = NIGHT;
  setLightDirection(h);
  applySkyColors(h);
  applySkyBodies(h);
  waterU.uSky.value
    .copy(skyU.uHor.value)
    .lerp(skyU.uTop.value, WATER_SKY_BLEND)
    .multiplyScalar(1 - NIGHT * WATER_SKY_NIGHT_DIM);
  applyInteriorLift(dt, h);
  applyUndergroundDark();
}
