// Animal folk (architecture §4.3): the low-poly rig for all 10 species, kids, townsfolk accessories, the Weighmaster
// and one quadruped builder for Biscuit and Pamela.
//
// Animal Crossing rule: every adult stands the same height (head top ~1.39-1.45 model units, a little
// more for tall ears), then FOLK_SCALE. Kids are 0.55 with a 1.18 head. The Weighmaster is twice that.
//
// Rigs are built from parts, but the groups are THREE.Bones and all the parts are baked into ONE vertex-coloured
// SkinnedMesh per character (skinning.ts). A full hero rig costs one draw call (plus its shadow) instead of ~15,
// which is what keeps phones under budget.
// makeFolk(...) returns { root, body, legs, arms, head, tail, phase, animate(dt, speed, opts) }:
// root is a Group you position and turn (+z is the face); the rest are bones you may pose.
export { FOLK_SCALE } from "./rig.js";
export type { AnimOpts, Folk, FolkOpts } from "./rig.js";
export { SPECIES_KEYS } from "./species/index.js";
export { makeFolk } from "./biped.js";
export { addJoeys, addPup } from "./riders.js";
export type { Joey } from "./riders.js";
export { TOWNSFOLK, makeTownsfolk } from "./townsfolk.js";
export { makeWeighmaster } from "./weighmaster.js";
export { makeQuad } from "./quad.js";
export type { Quad, QuadOpts } from "./quad.js";
export { portrait, disposePortraits } from "./portraits.js";
export type { PortraitOpts } from "./portraits.js";
export { createCrowd, crowdGeometry } from "./crowd.js";
export type { CrowdOpts } from "./crowd.js";
