// Boardwalks, stepping stones and lily pads for the Wisp Fen
import { R, TAU, lerp, pick, rnd, vary } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { box, cyl, sph } from "../core/geometry/primitives.js";
import { WATER_Y } from "../core/physics.js";
import { terrainH } from "../core/terrain/height_cache.js";
import { OUT } from "../core/geometry/batches.js";
import type { RegionPoint } from "../reg_a/vegetation-types.js";
import type { RegionBoardwalk } from "../reg_b/region-types-paths.js";
import { STONESETS } from "../reg_b/region-types-paths.js";
import { walkRampW } from "../under/regions/floors.js";

interface RegionBoardwalkOpts {
  gaps?: RegionPoint[];
}

const BOARDWALK_SAMPLE_SPACING = 1.8;
const BOARDWALK_MIN_CLEARANCE_ABOVE_GROUND = 0.14;
const BOARDWALK_MIN_CLEARANCE_ABOVE_WATER = 0.4;
const BOARDWALK_SMOOTHING_PASSES = 3;
const PLANK_PITCH = 0.3;
const PLANK_SKIP_CHANCE = 0.04;
const POST_MIN_EXPOSED_HEIGHT = 0.35;

interface BoardwalkSegment {
  start: RegionPoint;
  end: RegionPoint;
  startHeight: number;
  endHeight: number;
  length: number;
  dirX: number;
  dirZ: number;
  yaw: number;
  tilt: number;
  width: number;
}

function segmentLength(a: RegionPoint, b: RegionPoint): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function interpolatePoint(
  a: RegionPoint,
  b: RegionPoint,
  t: number,
): RegionPoint {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
}

function subdividePath(
  points: RegionPoint[],
  maxSpacing: number,
): RegionPoint[] {
  if (points.length === 0) return [];

  const samples: RegionPoint[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i]!;
    const end = points[i + 1]!;
    const count = Math.max(
      1,
      Math.ceil(segmentLength(start, end) / maxSpacing),
    );
    for (let j = 0; j < count; j++) {
      samples.push(interpolatePoint(start, end, j / count));
    }
  }
  samples.push(points[points.length - 1]!);
  return samples;
}

// Raise each sample above ground and water, then smooth dips without lowering the walkway.
function boardwalkHeights(samples: RegionPoint[]): number[] {
  const heights = samples.map(([x, z]) =>
    Math.max(
      terrainH(x, z) + BOARDWALK_MIN_CLEARANCE_ABOVE_GROUND,
      WATER_Y + BOARDWALK_MIN_CLEARANCE_ABOVE_WATER,
    ),
  );
  for (let pass = 0; pass < BOARDWALK_SMOOTHING_PASSES; pass++) {
    for (let i = 1; i < heights.length - 1; i++) {
      const neighborAverage = (heights[i - 1]! + heights[i + 1]!) / 2;
      heights[i] = Math.max(heights[i]!, neighborAverage);
    }
  }
  return heights;
}

function describeSegment(
  samples: RegionPoint[],
  heights: number[],
  index: number,
  width: number,
): BoardwalkSegment | null {
  const start = samples[index]!;
  const end = samples[index + 1]!;
  const length = segmentLength(start, end);
  if (length === 0) return null;

  const startHeight = heights[index]!;
  const endHeight = heights[index + 1]!;
  const dirX = (end[0] - start[0]) / length;
  const dirZ = (end[1] - start[1]) / length;
  return {
    start,
    end,
    startHeight,
    endHeight,
    length,
    dirX,
    dirZ,
    yaw: Math.atan2(-dirZ, dirX),
    tilt: Math.atan2(endHeight - startHeight, length),
    width,
  };
}

function layPlanks(segment: BoardwalkSegment): void {
  const { start, end, startHeight, endHeight, length, yaw, tilt, width } =
    segment;
  const plankCount = Math.max(1, Math.round(length / PLANK_PITCH));

  for (let i = 0; i < plankCount; i++) {
    // Draw the skip roll for every plank so the seeded sequence stays stable.
    if (R() < PLANK_SKIP_CHANCE) continue;

    const t = (i + 0.5) / plankCount;
    const [x, z] = interpolatePoint(start, end, t);
    const y = lerp(startHeight, endHeight, t);
    box(
      x,
      y - 0.07,
      z,
      0.26,
      0.07,
      width * rnd(0.94, 1.04),
      vary(0x7a6248, 0.12),
      PAT.PLANK,
      { ry: yaw + rnd(-0.03, 0.03), rx: 0, rz: tilt },
    );
  }
}

function layBeamsAndPosts(segment: BoardwalkSegment): void {
  const {
    start,
    end,
    startHeight,
    endHeight,
    length,
    dirX,
    dirZ,
    yaw,
    tilt,
    width,
  } = segment;
  const [x0, z0] = start;
  const [x1, z1] = end;
  const groundHeight = terrainH(x0, z0);
  const sideOffset = width / 2 - 0.1;
  const postHeight = startHeight - groundHeight + 0.2;
  const needsPost = groundHeight < startHeight - POST_MIN_EXPOSED_HEIGHT;

  for (const side of [-1, 1]) {
    const offsetX = -dirZ * side * sideOffset;
    const offsetZ = dirX * side * sideOffset;

    box(
      (x0 + x1) / 2 + offsetX,
      (startHeight + endHeight) / 2 - 0.16,
      (z0 + z1) / 2 + offsetZ,
      length + 0.04,
      0.09,
      0.1,
      0x4a3a2a,
      PAT.PLANK,
      { ry: yaw, rz: tilt },
    );

    if (needsPost) {
      cyl(
        x0 + offsetX,
        groundHeight - 0.3,
        z0 + offsetZ,
        0.07,
        0.08,
        postHeight,
        5,
        0x3e3226,
        PAT.BARK,
      );
    }
  }
}

function isGapSegment(gaps: RegionPoint[], index: number): boolean {
  return gaps.some(
    ([firstSkipped, firstKept]) => index >= firstSkipped && index < firstKept,
  );
}

export function boardwalk(
  points: RegionPoint[],
  width = 1.6,
  options: RegionBoardwalkOpts = {},
): RegionBoardwalk {
  const samples = subdividePath(points, BOARDWALK_SAMPLE_SPACING);
  const heights = boardwalkHeights(samples);
  const gaps = options.gaps ?? [];

  B.reset();
  B.to(OUT);
  B.occ = 0;

  for (let i = 0; i < samples.length - 1; i++) {
    if (isGapSegment(gaps, i)) continue;
    const segment = describeSegment(samples, heights, i, width);
    if (!segment) continue;

    layPlanks(segment);
    layBeamsAndPosts(segment);
    walkRampW(
      segment.start,
      segment.end,
      width + 0.05,
      segment.startHeight,
      segment.endHeight,
      "walk",
    );
  }

  return { S: samples, ys: heights };
}

// Stepping stones

export function wispStones(
  id: string,
  start: RegionPoint,
  end: RegionPoint,
): void {
  const length = segmentLength(start, end);
  if (length === 0) return;

  const dx = (end[0] - start[0]) / length;
  const dz = (end[1] - start[1]) / length;

  function pointAt(distance: number, offset = 0): RegionPoint {
    return [
      start[0] + dx * distance - dz * offset,
      start[1] + dz * distance + dx * offset,
    ];
  }

  let waterStart = -1;
  let waterEnd = -1;

  for (let distance = 0; distance <= length; distance += 0.1) {
    const [x, z] = pointAt(distance);

    if (terrainH(x, z) < WATER_Y - 0.12) {
      if (waterStart < 0) waterStart = distance;
      waterEnd = distance;
    }
  }

  if (waterStart < 0) return;

  const waterLength = waterEnd - waterStart;
  const segmentCount = Math.max(1, Math.ceil(waterLength / 1.05));
  const points: RegionPoint[] = [];

  // Alternate lateral offsets to form a gentle zigzag.
  for (let i = 0; i <= segmentCount; i++) {
    const distance = waterStart + (waterLength * i) / segmentCount;
    const offset = i % 2 === 0 ? -0.13 : 0.13;

    points.push(pointAt(distance, offset));
  }

  // Extend the walkable strip onto both banks.
  const stripStart = Math.max(0, waterStart - 0.7);
  const stripEnd = Math.min(length, waterEnd + 0.7);
  const halfWidth = 0.42;

  STONESETS.push({
    id,
    pts: points,
    y: 0.08,
    strip: [
      pointAt(stripStart, halfWidth),
      pointAt(stripEnd, halfWidth),
      pointAt(stripEnd, -halfWidth),
      pointAt(stripStart, -halfWidth),
    ],
  });
}

// Lily pads

export function lilyPads(
  centerX: number,
  centerZ: number,
  radius: number,
  count: number,
): void {
  const flowerColors = [0xf0d8e8, 0xf4f0e8, 0xf2d070];

  B.reset();
  B.to(OUT);
  B.occ = 0;

  for (let i = 0; i < count; i++) {
    const angle = rnd(0, TAU);
    const distance = Math.sqrt(R()) * radius;
    const x = centerX + Math.cos(angle) * distance;
    const z = centerZ + Math.sin(angle) * distance;

    if (terrainH(x, z) > WATER_Y - 0.1) continue;

    cyl(x, WATER_Y + 0.015, z, 0.32, 0.32, 0.015, 9, vary(0x4a7a3a, 0.12), 0, {
      occ: 0,
    });

    if (R() < 0.25) {
      sph(x + 0.08, WATER_Y + 0.07, z, 0.07, pick(flowerColors), 0, {
        det: 0,
        occ: 0,
      });
    }
  }
}
