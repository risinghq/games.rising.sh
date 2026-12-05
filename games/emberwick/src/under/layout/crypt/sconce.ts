// ---- ghost-light sconces ----
import { PAT } from "../../../core/materials/pattern_ids_uniforms.js";
import { B } from "../../../core/geometry/builder.js";
import { box, lathe } from "../../../core/geometry/primitives.js";
import { MET } from "../../../props/context.js";
import { kfire } from "../../../reg_b/region-types-paths.js";

const SCONCE_LIGHT = {
  s: 0.42,
  lit: true,
  ug: true,
  zone: "crypt",
  int: 3.2,
  range: 7,
  label: "a ghost-light",
};
const SCONCE_BOWL_PROFILE: [number, number][] = [
  [0.001, 0],
  [0.06, 0.0],
  [0.12, 0.1],
  [0.11, 0.13],
  [0.001, 0.06],
];
const SCONCE_BOWL_SIDES = 8;

export function ghostSconce(
  id: string,
  x: number,
  y: number,
  z: number,
  facing: number,
) {
  B.push(x, y, z, facing);
  box(0, -0.2, 0.03, 0.12, 0.42, 0.06, MET.iron, PAT.METAL);
  B.push(0, 0.05, 0.14, 0);
  lathe(0, 0, 0, SCONCE_BOWL_PROFILE, SCONCE_BOWL_SIDES, MET.iron, PAT.METAL);
  B.pop();
  const flame = B.wp(0, 0.18, 0.14);
  B.pop();
  return kfire(id, "ghost", flame.x, flame.y, flame.z, SCONCE_LIGHT);
}
