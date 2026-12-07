// ---- the painted base maps: the surface valley and the underground ---------------------------------
// Both are painted once at load; the minimap and the world map draw from them.
import type * as THREE from "three";
import { clamp, col } from "../../core/shared.js";
import { WATER_Y } from "../../core/physics.js";
import { wGloam } from "../../core/terrain/natural-height.js";
import { inWorld, terrainH } from "../../core/terrain/height-cache.js";
import { BUILDINGS } from "../../core/geometry/building-state.js";
import { CANOPIES, PLAZA } from "../../registry/scene.js";
import { groundColor, pathInfo } from "../../world/ground.js";
import { UGP, UGR, UGS } from "../../under/state.js";
import { _c1, _c2 } from "../../registry/time-keys.js";
import { MAPR } from "../shared.js";
import { MAPDOTS } from "../../registry/map-dots.js";
import {
  GLOAM_TINT_COLOR,
  GLOAM_TINT_STRENGTH,
  GLOAM_TINT_THRESHOLD,
  MAP_BUILDING_OUTLINE,
  MAP_CANOPY_COLOR,
  MAP_CELL_SIZE,
  MAP_DARK_BACKGROUND,
  MAP_PLAZA_COLOR,
  MAP_TEXTURE_SIZE,
  MAP_WALL_COLOR,
  OUTSIDE_WORLD_DIMMING,
  RELIEF_SHADE_MAX,
  RELIEF_SHADE_MIN,
  RELIEF_SHADE_STRENGTH,
  UNDERGROUND_FALLBACK_STYLE,
  UNDERGROUND_FILLS,
  UNDERGROUND_WALL_WIDTH,
  WATER_DEEP_COLOR,
  WATER_SHALLOW_COLOR,
  WATER_SHALLOW_DEPTH,
  WATER_SHALLOW_MIX,
  mapDot,
  mapProjector,
  mapTracePolygon,
} from "./style.js";

function mapTerrainColor(x: number, z: number, cell: number): THREE.Color {
  const height = terrainH(x, z);
  let color: THREE.Color;
  if (height < WATER_Y) {
    const depth = clamp(
      (height - WATER_Y + WATER_SHALLOW_DEPTH) / WATER_SHALLOW_DEPTH,
      0,
      1,
    );
    color = _c1
      .set(WATER_DEEP_COLOR)
      .lerp(_c2.set(WATER_SHALLOW_COLOR), depth * WATER_SHALLOW_MIX);
  } else {
    const slope =
      Math.hypot(
        terrainH(x + cell, z) - terrainH(x - cell, z),
        terrainH(x, z + cell) - terrainH(x, z - cell),
      ) /
      (2 * cell);
    color = groundColor(x, z, height, pathInfo(x, z), slope);
    // Light falls from the north-west: slopes facing it are brighter.
    const relief = terrainH(x - cell, z - cell) - terrainH(x + cell, z + cell);
    color.multiplyScalar(
      clamp(
        1 + relief * RELIEF_SHADE_STRENGTH,
        RELIEF_SHADE_MIN,
        RELIEF_SHADE_MAX,
      ),
    );
    const gloam = wGloam(x, z);
    if (gloam > GLOAM_TINT_THRESHOLD)
      color.lerp(_c2.set(GLOAM_TINT_COLOR), gloam * GLOAM_TINT_STRENGTH);
  }
  if (!inWorld(x, z)) color.multiplyScalar(OUTSIDE_WORLD_DIMMING);
  return color;
}

// One pixel per cell, in gamma space (a square root of the linear colour).
function mapPaintTerrainCells(): HTMLCanvasElement {
  const cells = Math.round(MAPR.size / MAP_CELL_SIZE);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = cells;
  const g = canvas.getContext("2d")!;
  const image = g.createImageData(cells, cells);
  const pixels = image.data;
  for (let row = 0; row < cells; row++) {
    for (let col = 0; col < cells; col++) {
      const x = MAPR.x0 + (col + 0.5) * MAP_CELL_SIZE;
      const z = MAPR.z0 + (row + 0.5) * MAP_CELL_SIZE;
      const color = mapTerrainColor(x, z, MAP_CELL_SIZE);
      const at = (row * cells + col) * 4;
      pixels[at] = clamp(Math.sqrt(color.r) * 255, 0, 255);
      pixels[at + 1] = clamp(Math.sqrt(color.g) * 255, 0, 255);
      pixels[at + 2] = clamp(Math.sqrt(color.b) * 255, 0, 255);
      pixels[at + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  return canvas;
}

function mapPaintSurfaceMarks(g: CanvasRenderingContext2D) {
  const project = mapProjector(MAP_TEXTURE_SIZE);
  const scale = MAPR.size / MAP_TEXTURE_SIZE;
  mapDot(g, ...project(0, 0), PLAZA.r / scale, MAP_PLAZA_COLOR);
  for (const canopy of CANOPIES) {
    mapDot(
      g,
      ...project(canopy.x, canopy.z),
      (canopy.r * 0.9) / scale,
      MAP_CANOPY_COLOR,
    );
  }
  for (const dot of MAPDOTS)
    mapDot(g, ...project(dot.x, dot.z), dot.r / scale, dot.c);
  for (const building of BUILDINGS) {
    if (!building.footprint) continue;
    mapTracePolygon(g, building.footprint, project);
    g.fillStyle = "#" + col(building.mapColor).getHexString();
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = MAP_BUILDING_OUTLINE;
    g.stroke();
  }
}

export function mapPaintSurface(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = MAP_TEXTURE_SIZE;
  const g = canvas.getContext("2d")!;
  g.imageSmoothingEnabled = true;
  g.drawImage(mapPaintTerrainCells(), 0, 0, MAP_TEXTURE_SIZE, MAP_TEXTURE_SIZE);
  mapPaintSurfaceMarks(g);
  return canvas;
}

// Passages and rooms carved out of the dark, with the cave walls drawn over them.
export function mapPaintUnderground(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = MAP_TEXTURE_SIZE;
  const g = canvas.getContext("2d")!;
  const project = mapProjector(MAP_TEXTURE_SIZE);
  g.fillStyle = MAP_DARK_BACKGROUND;
  g.fillRect(0, 0, MAP_TEXTURE_SIZE, MAP_TEXTURE_SIZE);
  for (const region of UGR) {
    if (!region.floor && !region.stairs) continue;
    const style =
      Object.keys(UGS).find((key) => UGS[key] === region.style) ||
      UNDERGROUND_FALLBACK_STYLE;
    mapTracePolygon(g, region.pts, project);
    g.fillStyle =
      UNDERGROUND_FILLS[style] ||
      UNDERGROUND_FILLS[UNDERGROUND_FALLBACK_STYLE]!;
    g.fill();
  }
  g.strokeStyle = MAP_WALL_COLOR;
  g.lineWidth = UNDERGROUND_WALL_WIDTH;
  g.lineCap = "round";
  for (const [from, to] of UGP.walls || []) {
    g.beginPath();
    g.moveTo(...project(from[0], from[1]));
    g.lineTo(...project(to[0], to[1]));
    g.stroke();
  }
  return canvas;
}
