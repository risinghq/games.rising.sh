import { PI, clamp } from "../kit.js";
import { PLACES } from "../../sim/layout.js";

export const SC = PLACES.scale,
  GX = PLACES.giant.x,
  GZ = PLACES.giant.z;
export const TOP = 0.23,
  YAW = -PI / 4; // the scale's platform; facing the isometric camera
export const LIFT = { x: -16.4, z: 13.6 };
export const PALLET = (k: number) => ({ x: -11.0 + k * 2.4, z: 17.0 });
export const PORCH = { x: -12.3, z: -10.0 };
export const MAYOR = { x: -13.4, z: 14.4 };
export const JUDGES = [
  { x: -8.6, z: 19.0 },
  { x: -7.2, z: 19.1 },
  { x: -5.8, z: 19.0 },
];
export const WM_HOME = {
  x: PLACES.weighmaster.x,
  z: PLACES.weighmaster.z,
  yaw: -1.33,
};
export const READOUT_LABEL = "Q.S.C. OFFICIAL SCALE";

export const COLORS = { O: 0xe39a52, S: 0xe8a77a, T: 0xd8b07c, W: 0xebe4d2 };
export const COLORS_BY_KEY: Record<string, number> = COLORS;
export const SHAPES = {
  tall: [0.9, 1.2],
  round: [1, 1],
  flat: [1.1, 0.78],
} satisfies Record<string, [number, number]>;
export const SHAPES_BY_KEY: Record<string, [number, number]> = SHAPES;
const RIVAL_LOOK = {
  vance: [0xe8b07a, "round"],
  tom: [0xd8b07c, "flat"],
  mavis: [0xe39a52, "round"],
  hoot: [0xe0904a, "tall"],
  vale: [0xe6863a, "tall"],
  lindqvist: [0xdcae86, "flat"],
  raccoons: [0xd98a3e, "round"],
} satisfies Record<string, [number, string]>;
export const RIVAL_LOOK_BY_KEY: Record<string, [number, string]> = RIVAL_LOOK;
const GROWER = {
  vance: "vance",
  tom: "bigtom",
  mavis: "mavis",
  hoot: "hoot",
  vale: "vale",
  lindqvist: "lindqvist",
};
export const GROWER_BY_KEY: Record<string, string> = GROWER;

/** Seconds on her lit face before the trick-or-treaters come up the path. */
export const LIT_HOLD = 2.6;

/** A fruit's size from its published estimate; the hidden weight never reaches the view. */
export const sizeOf = (est: number | null | undefined) =>
  clamp(1.2 * Math.sqrt(Math.max(est || 300, 50) / 1400), 0.42, 1.45);
export const smoothK = (x: number) => x * x * (3 - 2 * x);
