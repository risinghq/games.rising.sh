// Where the loose props stand. The first-person obstacles (obstacles.ts) are derived from these.
import { lerp, type V3 } from "../kit.js";
import { PLACES } from "../../sim/layout.js";
import type { N4, XZ } from "./stage.js";

export const GX = PLACES.giant.x,
  GZ = PLACES.giant.z;

/** Hay bales: x, z, stack level, yaw. */
export const BALES: N4[] = [
  [-9.2, -11.6, 0, 0],
  [-8.2, -11.6, 0, 0],
  [-7.2, -11.6, 0, 0],
  [-8.7, -11.6, 1, 0],
  [-7.7, -11.6, 1, 0],
  [-8.2, -11.6, 2, 0],
  [-12, -6.85, 0, 0.1],
  [-1, -6.85, 0, -0.1],
  [6.4, -6.85, 0, 0.3],
  [-18.9, 2.6, 0, 1.4],
  [-18.9, 1.5, 0, 1.6],
  [3.3, -7.9, 0, 0],
  [5.3, -7.9, 0, 0],
  [-3.1, -8.4, 0, 0.5],
];
/** Jack-o'-lanterns: x, y, z, yaw. y above 0.9 sits on a shelf and is drawn smaller. */
export const JACKS: N4[] = [
  [-12, 0.5, -6.85, 0.2],
  [-1, 0.5, -6.85, -0.2],
  [-5.8, 0.96, -7.25, 0],
  [-4.3, 0.96, -7.25, 0.1],
  [-12.9, 0, 6.4, -0.6],
  [-12.4, 0, -10.6, 0.3],
  [3.3, 0.5, -7.9, 0.2],
  [5.3, 0.5, -7.9, -0.2],
];
// lanterns and the string-light poles stand back off the road's verges (cars pass between them)
export const LANTERNS: XZ[] = [
  [-11.5, -3.15],
  [7.95, -2.85],
  [8.3, 15.3],
  [-11.5, 15.3],
  [-17, -3.15],
];
export const POLES = [-19, -13.5, -8, -1.6, 3, 7.8].map((x): V3 => [
  x,
  2.6,
  -6.55,
]);
export const CYPRESSES: N4[] = [
  [13.2, 2.8, -12.4, 1.1],
  [19.0, 2.8, -12.6, 0.9],
  [-19.0, 0, -19.0, 1.2],
  [-19.2, 0, 16.4, 1.0],
  [7.4, 0, 18.4, 0.9],
  [-8.6, 0, 18.6, 1.1],
];

// The shade sail's frame (the cloth itself is giant state); NW, NE, SW, SE corner heights.
export const SAIL = {
  x: GX + 0.7,
  z: GZ + 0.6,
  h: 1.6,
  y: [3.7, 3.35, 3.35, 3.0] satisfies N4,
};
export const sailY = (u: number, v: number) =>
  lerp(lerp(SAIL.y[0], SAIL.y[1], u), lerp(SAIL.y[2], SAIL.y[3], u), v);
export const sailCorners = (
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ] satisfies XZ[]
).map(([u, v]): V3 => [
  SAIL.x + (u * 2 - 1) * SAIL.h,
  sailY(u, v),
  SAIL.z + (v * 2 - 1) * SAIL.h,
]);
