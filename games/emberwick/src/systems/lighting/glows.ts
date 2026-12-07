// ---- glow sprites at light emitters ---------------------------------------------------------------
import * as THREE from "three";
import { SU } from "../../core/materials/pattern-ids-uniforms.js";
import type { CoreEmitter } from "../../core/emitters.js";
import { emitters } from "../../core/emitters.js";
import { scene } from "../../world/scene.js";
import { UG } from "../../under/state.js";
import type { ActorGlow } from "../particles.js";
import { PUni, P_FS, P_VS } from "../particles.js";
import { ORB } from "./light-pool.js";
import { CUT } from "../cutaway.js";
import { DARK } from "../../finale/midnight-field/state.js";

const GLOW_SIZE_SCALE = 1.6,
  GLOW_RENDER_ORDER = 7,
  GLOW_PEAK_ALPHA = 0.55,
  GLOW_FLICKER_DEPTH = 0.6,
  GLOW_DAY_ALPHA = 0.5,
  GLOW_UNDERGROUND_ALPHA = 0.85,
  GLOW_BUILDING_BASE = 0.35,
  GLOW_BUILDING_NIGHT_GAIN = 0.65,
  GLOW_OUTDOOR_BASE = 0.4,
  GLOW_OUTDOOR_NIGHT_GAIN = 0.6,
  GLOW_FADE_CUTOFF = 0.5;

let GLOW: ActorGlow | null = null;

// Run again whenever custom areas add or take away lights.
export function initGlows() {
  if (GLOW && GLOW.pts) {
    scene.remove(GLOW.pts);
    GLOW.pts.geometry.dispose();
  }
  const list = emitters.filter((e) => e.glow > 0);
  const n = list.length;
  const pos = new Float32Array(n * 3),
    colA = new Float32Array(n * 4),
    size = new Float32Array(n),
    shape = new Float32Array(n * 2);
  list.forEach((e, i) => {
    pos.set([e.p.x, e.p.y, e.p.z], i * 3);
    size[i] = e.glow * GLOW_SIZE_SCALE;
  });
  const g = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  const colAttr = new THREE.BufferAttribute(colA, 4).setUsage(
    THREE.DynamicDrawUsage,
  );
  g.setAttribute("position", posAttr);
  g.setAttribute("pcol", colAttr);
  g.setAttribute("psize", new THREE.BufferAttribute(size, 1));
  g.setAttribute("pshape", new THREE.BufferAttribute(shape, 2));
  const m =
    (GLOW && GLOW.mat) ||
    new THREE.ShaderMaterial({
      uniforms: PUni,
      vertexShader: P_VS,
      fragmentShader: P_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = GLOW_RENDER_ORDER;
  scene.add(pts);
  GLOW = {
    list,
    colA,
    attr: colAttr,
    pos,
    posAttr,
    pts,
    mat: m,
  };
}

// How bright an emitter's glow is before flicker: by time of day, then hidden by group fade, by
// the underground slice, and by the cutaway.
function glowAlpha(e: CoreEmitter, night: number): number {
  let a: number;
  if (e.night) a = night;
  else if (e.day) a = (1 - night) * GLOW_DAY_ALPHA;
  else if (e.ug) a = GLOW_UNDERGROUND_ALPHA;
  else if (e.b) a = GLOW_BUILDING_BASE + GLOW_BUILDING_NIGHT_GAIN * night;
  else a = GLOW_OUTDOOR_BASE + GLOW_OUTDOOR_NIGHT_GAIN * night;
  if (e.grp) a *= e.grp.fade < GLOW_FADE_CUTOFF ? 0 : e.grp.fade;
  const hiddenByView = e.ug ? !UG.ugShown : UG.surfHidden || UG.dir > 0;
  if (e !== ORB.e && hiddenByView) a = 0;
  if (e.b && CUT.b === e.b && e.f > CUT.f && CUT.enabled) a = 0;
  return a;
}

export function updateGlows(t: number) {
  if (!GLOW) return;
  const night = SU.uNight.value,
    colors = GLOW.colA;
  GLOW.list.forEach((e, i) => {
    const alpha = glowAlpha(e, night);
    const flicker =
      1 -
      e.flick *
        GLOW_FLICKER_DEPTH *
        (0.5 + 0.5 * Math.sin(t * 9 + e.seed) * Math.sin(t * 5.3 + e.seed * 2));
    if (e.dynamic) {
      GLOW!.pos[i * 3] = e.p.x;
      GLOW!.pos[i * 3 + 1] = e.p.y;
      GLOW!.pos[i * 3 + 2] = e.p.z;
      GLOW!.posAttr.needsUpdate = true;
    }
    colors[i * 4] = e.color.r;
    colors[i * 4 + 1] = e.color.g;
    colors[i * 4 + 2] = e.color.b;
    colors[i * 4 + 3] = alpha * GLOW_PEAK_ALPHA * flicker * e.on * (1 - DARK.k);
  });
  GLOW.attr.needsUpdate = true;
}
