// ---- terrain -------------------------------------------------------------------
// The village sits in a bowl of rolling country. Beyond it the land becomes a set of
// regions: farmland to the south, the Wisp Fen to the south-west, the Barrow Downs to the
// west, the Gloamwood under the mountain to the north-east, and the mountain across the north.
import type {
  CoreCircle,
  CoreEllipse,
  CorePoint,
  CoreVec2,
} from "../shared.js";
import { sstep } from "../shared.js";
import type { CorePad } from "./pads.js";
import type { CoreCarve } from "./carves.js";

type CoreBeacon = [x: number, z: number, id: string];
export type CoreBarrow = [x: number, z: number, r: number, h: number];

export const RIVER: CoreVec2[] = [
  [57, -100],
  [52, -62],
  [47.5, -32],
  [45, -8],
  [44.8, 12],
  [48, 36],
  [54, 62],
  [60, 100],
  [66, 138],
  [72, 185],
];
export const POND: CoreCircle = { x: -41, z: 35, r: 7.5 };
export const PADS: CorePad[] = []; // flattened ground: oriented rects with a flat margin and a blend falloff
export const CARVES: CoreCarve[] = []; // polygons where the terrain never counts as ground (stairwells, the cave)
export const MOUTH: CorePoint & { F: number } = { x: -8, z: 0, F: 0 }; // troll cave mouth (z and floor height set below)
export const WORLD = { cx: -5, cz: 8, r: 166 };
// region anchors (also used by the region builders and the story)
export const REG: {
  fen: CoreEllipse;
  downs: CoreEllipse;
  gloam: CoreEllipse;
  circle: CoreCircle;
  barrow: CorePoint;
  hollow: CorePoint;
  field: CorePoint;
} = {
  fen: { x: -100, z: 78, rx: 50, rz: 44 },
  downs: { x: -112, z: -42, rx: 52, rz: 50 },
  gloam: { x: 100, z: -60, rx: 52, rz: 46 },
  circle: { x: -112, z: -61, r: 10 },
  barrow: { x: -140, z: -38 },
  hollow: { x: 118, z: -88 },
  field: { x: -13, z: 108 },
};
export function wFields(x: number, z: number): number {
  return sstep(48, 75, z) * (1 - sstep(-75, -95, x));
}
export function longFieldK(x: number, z: number): number {
  return (
    (1 - sstep(15, 18, Math.abs(x - REG.field.x))) *
    (1 - sstep(12.5, 15.5, Math.abs(z - REG.field.z)))
  );
}
// hilltop beacons (fast-travel wayfires once lit)
export const BEACONS: CoreBeacon[] = [
  [-104, 126, "heath"],
  [102, 98, "meadow"],
  [126, -18, "gloamridge"],
  [-140, 6, "westridge"],
];
