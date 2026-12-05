// ---- Orrin's Tower: the measures its shell, rooms and finial share ----
import { PI } from "../../core/shared.js";

export const TOWER_RADIUS = 4.6;
export const TOWER_WALL_THICKNESS = 0.38;
export const TOWER_WALL_TOP = 10.4;
export const TOWER_ROOF_HEIGHT = 7.6;
export const TOWER_TRIM_COLOR = 0x3a3040;

export const TOWER_FLOOR = {
  alchemyLab: 0,
  library: 1,
  observatory: 2,
} as const;

// A point against the inner face of octagon wall `k`, and the angle that faces the room.
export function towerWallPos(
  k: number,
  inset = 0.25,
): [number, number, number] {
  const a = (k * PI) / 4;
  const d = TOWER_RADIUS * Math.cos(PI / 8) - TOWER_WALL_THICKNESS - inset;
  return [Math.sin(a) * d, Math.cos(a) * d, a + PI];
}
