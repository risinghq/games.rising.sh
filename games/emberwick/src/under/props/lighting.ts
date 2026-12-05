// ---- underground props: torches and lanterns --------------------------------------------
import { PAT } from "../../core/materials/pattern_ids_uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box, cyl } from "../../core/geometry/primitives.js";
import type { GeomColor } from "../../props/context.js";
import { MET, WOOD, fire, gy } from "../../props/context.js";
import { lanternHang } from "../../props/lights_plants.js";

const SCONCE_FIRE = { int: 4.5, range: 7.5, color: 0xff8a3a };
const POST_LANTERN_HEIGHT = 2.3;
const POST_LANTERN_LIGHT = { night: 0, int: 4.5, range: 8, chain: 0.25 };

interface RegionTorchOpts {
  int?: number;
  range?: number;
  color?: GeomColor;
}

// A wall bracket holding a tilted torch, lit at its tip.
export function torchSconce(
  x: number,
  y: number,
  z: number,
  ry: number,
  o: RegionTorchOpts = {},
) {
  const TORCH_TILT = 0.45;
  B.push(x, y, z, ry);
  box(0, -0.25, 0.04, 0.1, 0.5, 0.08, MET.iron, PAT.METAL);
  B.push(0, 0.1, 0.16, 0, TORCH_TILT);
  cyl(0, -0.25, 0, 0.035, 0.045, 0.5, 6, WOOD.dark, PAT.BARK);
  cyl(0, 0.2, 0, 0.07, 0.05, 0.1, 6, MET.iron, PAT.METAL);
  B.pop();
  fire(0, 0.38, 0.3, 0.42, {
    int: o.int ?? SCONCE_FIRE.int,
    range: o.range ?? SCONCE_FIRE.range,
    color: o.color ?? SCONCE_FIRE.color,
  });
  B.pop();
}

// A post with an arm, and a lantern hanging from a chain at the arm's end.
export function postLantern(
  x: number,
  z: number,
  ry: number,
  h = POST_LANTERN_HEIGHT,
) {
  const armY = h - 0.12;
  const lanternY = h - 0.62;
  B.push(x, gy(x, z), z, ry);
  box(0, 0, 0, 0.22, h, 0.22, WOOD.dark, PAT.BARK, { occ: 1 });
  box(0, armY, 0.25, 0.08, 0.08, 0.5, WOOD.dark, PAT.PLANK);
  B.pop();
  B.push(x, 0, z, ry);
  const lantern = lanternHang(0, lanternY, 0.45, POST_LANTERN_LIGHT);
  B.pop();
  return lantern;
}
