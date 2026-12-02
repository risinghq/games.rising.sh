// The Wisp Fen, the Barrow Downs and the Gloamwood

interface RegionBoardwalkOpts {
  gaps?: RegionPoint[];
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
    const length = segmentLength(start, end);
    const count = Math.max(1, Math.ceil(length / maxSpacing));

    for (let j = 0; j < count; j++) {
      samples.push(interpolatePoint(start, end, j / count));
    }
  }

  samples.push(points[points.length - 1]!);

  return samples;
}

// Boardwalks

function boardwalk(
  points: RegionPoint[],
  width = 1.6,
  options: RegionBoardwalkOpts = {},
): RegionBoardwalk {
  const samples = subdividePath(points, 1.8);
  const gaps = options.gaps ?? [];

  const heights = samples.map(([x, z]) =>
    Math.max(terrainH(x, z) + 0.14, WATER_Y + 0.4),
  );

  // Smooth elevation changes without lowering the boardwalk.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i < heights.length - 1; i++) {
      const average = (heights[i - 1]! + heights[i + 1]!) / 2;
      heights[i] = Math.max(heights[i]!, average);
    }
  }

  B.reset();
  B.to(OUT);
  B.occ = 0;

  for (let i = 0; i < samples.length - 1; i++) {
    if (gaps.some(([start, end]) => i >= start && i < end)) continue;

    const start = samples[i]!;
    const end = samples[i + 1]!;
    const [x0, z0] = start;
    const [x1, z1] = end;
    const y0 = heights[i]!;
    const y1 = heights[i + 1]!;

    const length = segmentLength(start, end);
    if (length === 0) continue;

    const dx = (x1 - x0) / length;
    const dz = (z1 - z0) / length;
    const yaw = Math.atan2(-dz, dx);
    const tilt = Math.atan2(y1 - y0, length);
    const plankCount = Math.max(1, Math.round(length / 0.3));

    for (let j = 0; j < plankCount; j++) {
      // Keep the same seeded random sequence while leaving occasional planks out.
      if (R() < 0.04) continue;

      const t = (j + 0.5) / plankCount;
      const [x, z] = interpolatePoint(start, end, t);
      const y = lerp(y0, y1, t);

      box(
        x, y - 0.07, z,
        0.26, 0.07, width * rnd(0.94, 1.04),
        vary(0x7a6248, 0.12),
        PAT.PLANK,
        { ry: yaw + rnd(-0.03, 0.03), rx: 0, rz: tilt },
      );
    }

    const groundHeight = terrainH(x0, z0);
    const beamOffset = width / 2 - 0.1;

    for (const side of [-1, 1]) {
      const offsetX = -dz * side * beamOffset;
      const offsetZ = dx * side * beamOffset;

      // Longitudinal support beam.
      box(
        (x0 + x1) / 2 + offsetX,
        (y0 + y1) / 2 - 0.16,
        (z0 + z1) / 2 + offsetZ,
        length + 0.04, 0.09, 0.1,
        0x4a3a2a,
        PAT.PLANK,
        { ry: yaw, rz: tilt },
      );

      if (groundHeight < y0 - 0.35) {
        cyl(
          x0 + offsetX,
          groundHeight - 0.3,
          z0 + offsetZ,
          0.07, 0.08,
          y0 - groundHeight + 0.2,
          5,
          0x3e3226,
          PAT.BARK,
        );
      }
    }

    walkRampW(start, end, width + 0.05, y0, y1, 'walk');
  }

  return { S: samples, ys: heights };
}

// Stepping stones

function wispStones(id: string, start: RegionPoint, end: RegionPoint): void {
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

function lilyPads(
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

    cyl(
      x, WATER_Y + 0.015, z,
      0.32, 0.32, 0.015,
      9,
      vary(0x4a7a3a, 0.12),
      0,
      { occ: 0 },
    );

    if (R() < 0.25) {
      sph(
        x + 0.08, WATER_Y + 0.07, z,
        0.07,
        pick(flowerColors),
        0,
        { det: 0, occ: 0 },
      );
    }
  }
}
