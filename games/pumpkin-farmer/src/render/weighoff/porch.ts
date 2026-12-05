import * as THREE from "three";
import { lerp, damp, PM, billboards, glowTex } from "../kit.js";
import { fogPatch } from "../fog.js";
import type { State } from "../../sim/types.js";
import type { GiantPlant } from "../../sim/state.js";
import type { WeighoffCtx, Part } from "./context.js";
import type { FruitFactory } from "./fruit.js";
import { COLORS, PORCH, YAW } from "./constants.js";

const CARVE_SIZE = 256;

/** Halloween's giant by the barn door. Her front hemisphere takes the carving as an emissive map (planar UVs from object space). */
export function createPorch({ root }: WeighoffCtx, fruit: FruitFactory) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = CARVE_SIZE;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  const carveU = {
    uCarve: { value: tex },
    uCarveOn: { value: 0 },
    uGlow: { value: 0 },
  };
  const mat = PM(COLORS.O, { roughness: 0.7 });
  mat.onBeforeCompile = (sh) => {
    fogPatch(sh);
    Object.assign(sh.uniforms, carveU);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvObj = position;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vObj;\nuniform sampler2D uCarve;\nuniform float uCarveOn, uGlow;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 cuv = vec2(vObj.x / 1.7 + 0.5, (vObj.y - 0.02) / 1.0);
        float front = smoothstep(0.05, 0.4, vObj.z) * step(0.0, cuv.x) * step(cuv.x, 1.0) * step(0.0, cuv.y) * step(cuv.y, 1.0);
        vec4 ck = texture2D(uCarve, cuv) * front * uCarveOn;
        diffuseColor.rgb *= 1.0 - 0.8 * ck.g - 0.25 * ck.r;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlow * (vec3(1.0, 0.62, 0.22) * ck.r * 0.9 + vec3(1.0, 0.82, 0.38) * ck.g * 2.6);`,
      );
  };
  mat.customProgramCacheKey = () => "porch-carve";
  const porch = fruit.make(mat);
  const glow = billboards(1, {
    map: glowTex(),
    blending: THREE.AdditiveBlending,
  });
  glow.mesh.visible = false;
  root.add(glow.mesh);

  /** The mask the winter UI drew: R shaves a glow, G punches a blaze. No canvas clears last year's face. */
  function paintCarve(mask: HTMLCanvasElement | null | undefined) {
    const g = canvas.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, CARVE_SIZE, CARVE_SIZE);
    if (mask) g.drawImage(mask, 0, 0, CARVE_SIZE, CARVE_SIZE);
    tex.needsUpdate = true;
    carveU.uCarveOn.value = mask ? 1 : 0;
  }

  const plantOf = (s: State): GiantPlant | null => {
    const p = (s.winter.plot === 2 ? s.giant?.plot2 : s.giant) ?? null;
    return p && p.setDay != null ? p : null;
  };

  function sync(s: State, dt: number, t: number) {
    const carved = s.winter.carved,
      p = plantOf(s);
    porch.g.visible = !!p;
    if (!p) {
      glow.mesh.visible = false;
      return;
    }
    fruit.dress(porch, p, p.est || p.wc);
    porch.g.position.set(PORCH.x, 0, PORCH.z);
    porch.g.rotation.y = YAW;
    porch.stache.visible = !!p.mustache && !carved;
    if (!carved) carveU.uCarveOn.value = 0; // last year's face never shows on this year's uncarved giant
    carveU.uGlow.value = lerp(
      carveU.uGlow.value,
      carved ? 1.4 + Math.sin(t * 7.3) * 0.12 + Math.sin(t * 3.1) * 0.08 : 0,
      damp(dt, 3),
    );
    glow.mesh.visible = carved;
    if (carved) {
      glow.set(
        0,
        PORCH.x + 0.5,
        0.7,
        PORCH.z + 0.5,
        3.2,
        3.2,
        0.55 + Math.sin(t * 6) * 0.06,
      );
      glow.commit();
    }
  }

  return {
    sync,
    paintCarve,
    hide() {
      porch.g.visible = false;
      glow.mesh.visible = false;
    },
  } satisfies Part;
}
