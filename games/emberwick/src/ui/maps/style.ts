// ---- map canvases: sizes, palette and shared drawing helpers -------------------------------------
import { PI, TAU } from "../../core/shared.js";
import { player } from "../../chars/population/placement.js";
import { MAPR } from "../shared.js";

export const MAP_TEXTURE_SIZE = 1024;
export const MAP_CELL_SIZE = 2.4;
export const MINIMAP_REFERENCE_SIZE = 344;
export const MINIMAP_ZOOM = 3.4;
export const MINIMAP_VIEW_RANGE = 60;

export const MAP_LAND_BACKGROUND = "#2a3a22";
export const MAP_DARK_BACKGROUND = "#17130f";
export const MAP_PLAZA_COLOR = "#9a9488";
export const MAP_CANOPY_COLOR = "rgba(30,50,24,0.55)";
export const MAP_BUILDING_OUTLINE = "rgba(20,14,10,0.85)";
export const MAP_WALL_COLOR = "rgba(10,8,6,0.9)";
export const MAP_LIT_FIRE = "#ffb04a";
export const MAP_COLD_FIRE = "#5a5a5a";
export const MAP_COLD_FIRE_BIG = "#4a4640";
const MAP_PLAYER_FILL = "#f0a541";
export const MAP_PLAYER_OUTLINE = "#1a120a";
export const MAP_TARGET_FILL = "#ffd38a";
const MAP_TARGET_OUTLINE = "#2a1a0a";
export const MAP_PARTY_DOT = "#9cc07a";
export const MAP_FOLK_DOT = "#f1e6cf";
export const MAP_BOSS_DOT = "#c8a0ff";
export const MAP_ENEMY_DOT = "#9a7ad8";

export const WATER_DEEP_COLOR = 0x2f5f74;
export const WATER_SHALLOW_COLOR = 0x5a94a8;
export const WATER_SHALLOW_DEPTH = 1.4;
export const WATER_SHALLOW_MIX = 0.6;
export const GLOAM_TINT_COLOR = 0x1a1a24;
export const GLOAM_TINT_THRESHOLD = 0.3;
export const GLOAM_TINT_STRENGTH = 0.35;
export const OUTSIDE_WORLD_DIMMING = 0.45;
export const RELIEF_SHADE_STRENGTH = 0.12;
export const RELIEF_SHADE_MIN = 0.6;
export const RELIEF_SHADE_MAX = 1.3;

// Underground room fills by wall style; an unknown style falls back to earth.
export const UNDERGROUND_FILLS: Record<string, string> = {
  earth: "#7a6247",
  masonry: "#8a8274",
  arcane: "#6c6e80",
  rock: "#6a625a",
  crypt: "#7e8074",
};
export const UNDERGROUND_FALLBACK_STYLE = "earth";
export const UNDERGROUND_WALL_WIDTH = 3;

// World coordinates to pixels on a square canvas that covers the map area.
export function mapProjector(
  canvasSize: number,
): (x: number, z: number) => [number, number] {
  const metersPerPixel = MAPR.size / canvasSize;
  return (x, z) => [
    (x - MAPR.x0) / metersPerPixel,
    (z - MAPR.z0) / metersPerPixel,
  ];
}

export function mapCircle(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
) {
  g.beginPath();
  g.arc(x, y, radius, 0, TAU);
}

export function mapDot(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  fill: string,
) {
  g.fillStyle = fill;
  mapCircle(g, x, y, radius);
  g.fill();
}

export function mapTracePolygon(
  g: CanvasRenderingContext2D,
  points: number[][],
  project: (x: number, z: number) => [number, number],
) {
  g.beginPath();
  points.forEach(([x, z], i) => {
    const [px, py] = project(x!, z!);
    if (i) g.lineTo(px, py);
    else g.moveTo(px, py);
  });
  g.closePath();
}

// The player's arrow: a tip ahead, two wings behind and a notch between them.
export function mapPlayerArrow(
  g: CanvasRenderingContext2D,
  x: number,
  z: number,
  reach: number,
  wing: number,
  notch: number,
  lineWidth: number,
) {
  const fx = Math.sin(player.face);
  const fz = Math.cos(player.face);
  g.fillStyle = MAP_PLAYER_FILL;
  g.strokeStyle = MAP_PLAYER_OUTLINE;
  g.lineWidth = lineWidth;
  g.beginPath();
  g.moveTo(x + fx * reach, z + fz * reach);
  g.lineTo(x - fx * wing + fz * wing, z - fz * wing - fx * wing);
  g.lineTo(x - fx * notch, z - fz * notch);
  g.lineTo(x - fx * wing - fz * wing, z - fz * wing + fx * wing);
  g.closePath();
  g.fill();
  g.stroke();
}

// The tracked objective: a diamond centred on the current origin.
export function mapTargetDiamond(
  g: CanvasRenderingContext2D,
  half: number,
  lineWidth: number,
) {
  g.rotate(PI / 4);
  g.fillStyle = MAP_TARGET_FILL;
  g.strokeStyle = MAP_TARGET_OUTLINE;
  g.lineWidth = lineWidth;
  g.fillRect(-half, -half, half * 2, half * 2);
  g.strokeRect(-half, -half, half * 2, half * 2);
}
