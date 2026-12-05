// Shared materials and geometry helpers, ported from aesthetics/prototype-1.html. Everything is low-poly and flat-shaded
// except pumpkins, which are the one thing drawn smooth. The parts live in kit/; the renderer imports them from here.
import * as THREE from "three";
import {
  mergeGeometries,
  mergeVertices,
} from "three/addons/utils/BufferGeometryUtils.js";

export { THREE, mergeGeometries, mergeVertices };
export * from "./kit/math.js";
export * from "./kit/glide.js";
export * from "./kit/materials.js";
export * from "./kit/shapes.js";
export * from "./kit/merge.js";
export * from "./kit/dispose.js";
export * from "./kit/textures.js";
export * from "./kit/pumpkins.js";
export * from "./kit/instancing.js";
export * from "./kit/billboards.js";
