// ---- light pool: the few real lights go to the emitters nearest the focus -------------------------
import type * as THREE from "three";
import { dampf } from "../../core/shared.js";
import type { CoreEmitter } from "../../core/emitters.js";
import { emitters } from "../../core/emitters.js";
import { pool } from "../../world/sky.js";
import { UG } from "../../under/state.js";
import { V } from "../../village/state.js";
import { player } from "../../chars/population/placement.js";
import { CUT } from "../cutaway.js";
import { CAM } from "../camera.js";
import { DARK } from "../../finale/midnight-field/state.js";
import { EDITOR } from "../../editor/api.js";

const POOL_MAX_DISTANCE = 34,
  POOL_MIN_TIME_FACTOR = 0.03,
  POOL_HEIGHT_WEIGHT = 0.5,
  POOL_HEIGHT_WEIGHT_UNDERGROUND = 1.2,
  POOL_PEEK_PENALTY = 5,
  POOL_PRIORITY_WEIGHT = 3,
  POOL_FADE_OUT_RATE = 10,
  POOL_FADE_IN_RATE = 9,
  POOL_FLICKER_SLOW = 11,
  POOL_FLICKER_FAST = 6.7,
  POOL_OUTDOOR_DAY_SHARE = 0.5,
  POOL_UNDERGROUND_BOOST = 1.7,
  POOL_UNDERGROUND_RANGE = 1.25;

export let NIGHT = 0;
export const ORB: { e: CoreEmitter } = { e: null! };

interface LightView {
  underground: boolean;
  inside: typeof CUT.b | null;
  floor: number;
  peekZone: string | null;
}

function currentLightView(): LightView {
  const underground = !!UG.zone;
  const peekZone =
    !underground && UG.peek
      ? CUT.b === V.inn
        ? "cellar"
        : CUT.b === V.tower
          ? "vault"
          : null
      : null;
  return {
    underground,
    inside: !underground && CUT.enabled ? CUT.b : null,
    floor: CUT.f,
    peekZone,
  };
}

// How much of its strength an emitter has at this time of day.
function emitterTimeFactor(e: CoreEmitter): number {
  return e.night ? NIGHT : e.day ? 1 - NIGHT : 1;
}

// Extra distance an emitter costs to be picked, or null when this view never shows it.
function lightViewPenalty(e: CoreEmitter, view: LightView): number | null {
  if (e === ORB.e) return 0; // the staff orb goes everywhere the party goes
  if (view.underground) return e.ug ? 0 : null;
  if (e.ug) return e.zone === view.peekZone ? POOL_PEEK_PENALTY : null;
  if (view.inside) return e.b === view.inside && e.f === view.floor ? 0 : null;
  return e.b && !e.b.s.openAir ? null : 0;
}

function focusPoint() {
  return EDITOR.active ? CAM.tgt : player;
}

// The emitters that deserve a real light now, nearest first (priority pulls one nearer).
function pickLitEmitters(view: LightView): CoreEmitter[] {
  const focus = focusPoint();
  const heightWeight = view.underground
    ? POOL_HEIGHT_WEIGHT_UNDERGROUND
    : POOL_HEIGHT_WEIGHT;
  const candidates: [number, CoreEmitter][] = [];
  for (const e of emitters) {
    if (e.int <= 0 || !e.on) continue;
    if (emitterTimeFactor(e) < POOL_MIN_TIME_FACTOR) continue;
    const penalty = lightViewPenalty(e, view);
    if (penalty === null) continue;
    const d =
      Math.hypot(e.p.x - focus.x, e.p.z - focus.z) +
      Math.abs(e.p.y - focus.y) * heightWeight +
      penalty;
    if (d > POOL_MAX_DISTANCE) continue;
    candidates.push([d - e.prio * POOL_PRIORITY_WEIGHT, e]);
  }
  candidates.sort((a, b) => a[0] - b[0]);
  return candidates.slice(0, pool.length).map((c) => c[1]);
}

// Lights keep their emitter when it still qualifies; the rest hand theirs over to newcomers.
function assignPoolLights(wanted: Set<CoreEmitter>) {
  for (const l of pool)
    if (l.userData.em && !wanted.has(l.userData.em)) l.userData.em = null;
  for (const e of wanted) {
    if (pool.some((l: THREE.PointLight) => l.userData.em === e)) continue;
    const free = pool.find((l: THREE.PointLight) => !l.userData.em);
    if (free) {
      free.userData.em = e;
      free.intensity = 0;
    }
  }
}

function driveLight(
  l: THREE.PointLight,
  view: LightView,
  dt: number,
  t: number,
) {
  const e = l.userData.em;
  if (!e) {
    l.intensity = dampf(l.intensity, 0, POOL_FADE_OUT_RATE, dt);
    return;
  }
  const flicker =
    1 -
    e.flick *
      (0.5 +
        0.5 *
          Math.sin(t * POOL_FLICKER_SLOW + e.seed) *
          Math.sin(t * POOL_FLICKER_FAST + e.seed * 3));
  let target = e.int * emitterTimeFactor(e) * flicker * (1 - DARK.k);
  if (!e.b && !e.ug && !view.inside && e !== ORB.e) {
    target *= POOL_OUTDOOR_DAY_SHARE + NIGHT * POOL_OUTDOOR_DAY_SHARE;
  }
  if (e.ug) target *= POOL_UNDERGROUND_BOOST; // the dark down there needs lamps to carry
  l.position.copy(e.p);
  l.color.copy(e.color);
  l.distance = e.range * (e.ug ? POOL_UNDERGROUND_RANGE : 1);
  l.intensity = dampf(l.intensity, target, POOL_FADE_IN_RATE, dt);
}

export function updateLights(dt: number, t: number) {
  const view = currentLightView();
  assignPoolLights(new Set(pickLitEmitters(view)));
  for (const l of pool) driveLight(l, view, dt, t);
}

export function setNIGHT(value: typeof NIGHT): void {
  NIGHT = value;
}
