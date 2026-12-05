// ---- overlay materials and shared marker geometry ----------------------------------------------
import { worldMat } from "../../core/materials/world_material.js";
import type { EditorMats } from "../types_state.js";
import { edMat } from "../overlay/material.js";

export const DOT_RADIUS = 0.28;
export const DOT_WIDTH_SEGMENTS = 12;
export const DOT_HEIGHT_SEGMENTS = 8;
export const MARK_RADIUS = 0.32;
const GHOST_OPACITY = 0.55;

const AMBER = 0xf0a541;
const HONEY = 0xffd38a;
const PARCHMENT = 0xf1e6cf;
const DUST = 0xb9ab8f;
const LAMPLIGHT = 0xffe08a;
const GLOAM_PURPLE = 0x9a7ad8;
const WATER_BLUE = 0x6ab8ff;

// Materials that draw over the world (depth test off) are the ones the cursor must always see.
export function edBuildMaterials(): EditorMats {
  return {
    ring: edMat(AMBER, 0.85),
    ringDim: edMat(DUST, 0.35),
    sel: edMat(HONEY, 0.9, false),
    hover: edMat(PARCHMENT, 0.45, false),
    draw: edMat(HONEY, 0.65, false),
    dot: edMat(HONEY, 0.95, false),
    mark: edMat(PARCHMENT, 0.8, false),
    pin: edMat(AMBER, 0.9),
    pinGem: edMat(HONEY, 0.95),
    light: edMat(LAMPLIGHT, 0.8, false),
    gloam: edMat(GLOAM_PURPLE, 0.6),
    clear: edMat(PARCHMENT, 0.45),
    water: edMat(WATER_BLUE, 0.6),
    ghost: worldMat({
      transparent: true,
      opacity: GHOST_OPACITY,
      depthWrite: false,
    }),
  };
}
