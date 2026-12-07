import type * as THREE from "three";

import { PI, TAU, lerp, rnd, vary } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";

import { B } from "../core/geometry/builder.js";
import { OUT } from "../core/geometry/batches.js";
import { box, cyl, lathe, sph } from "../core/geometry/primitives.js";

import { addCircW, addColW } from "../core/physics.js";
import { terrainH } from "../core/terrain/height-cache.js";
import { kfire, type RegionKFireOpts } from "../core/kfires.js";

import { MET, WOOD } from "../props/context.js";
import { NO_GRASS } from "../registry/scene.js";
import { MAPDOTS } from "../registry/map-dots.js";

import type { RegionPoint } from "../vegetation/vegetation-types.js";

interface StoneWallOptions {
  c?: THREE.ColorRepresentation;
}

interface StandingStoneOptions {
  ry?: number;
  w?: number;
  c?: THREE.ColorRepresentation;
  rune?: THREE.ColorRepresentation;
  runePat?: number;
  runeEm?: number;
}

interface BrazierOptions extends RegionKFireOpts {
  id: string;
  kind?: string;
  y?: number;
  h?: number;
}

interface FireLandmarkOptions {
  collisionRadius: number;
  collisionHeight: number;

  grassRadius: number;

  mapRadius: number;
  mapColor: string;
}

// Shared helpers

function resetOutdoorBuilder(occlusion: number): void {
  B.reset();
  B.to(OUT);
  B.occ = occlusion;
}

function assertPositive(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive finite number`);
  }
}

function registerFireLandmark(
  x: number,
  y: number,
  z: number,
  options: FireLandmarkOptions,
): void {
  addCircW(x, z, options.collisionRadius, y - 0.5, y + options.collisionHeight);

  NO_GRASS.push({
    x,
    z,
    r: options.grassRadius,
  });

  MAPDOTS.push({
    x,
    z,
    r: options.mapRadius,
    c: options.mapColor,
  });
}

// Stone walls

export function stoneWall(
  points: RegionPoint[],
  height = 0.85,
  options: StoneWallOptions = {},
): void {
  assertPositive(height, "Stone wall height");

  if (points.length < 2) {
    return;
  }

  const color = options.c ?? 0x9a948a;

  const courseCount = 3;
  const courseHeight = height / courseCount;
  const stoneSpacing = 0.55;

  resetOutdoorBuilder(0);

  for (let i = 0; i < points.length - 1; i++) {
    const [x0, z0] = points[i]!;
    const [x1, z1] = points[i + 1]!;

    const dx = x1 - x0;
    const dz = z1 - z0;

    const length = Math.hypot(dx, dz);

    if (!Number.isFinite(length) || length === 0) {
      continue;
    }

    const directionX = dx / length;
    const directionZ = dz / length;

    const yaw = Math.atan2(-dz, dx);

    const stoneCount = Math.max(1, Math.round(length / stoneSpacing));

    // Track terrain elevations for the segment's collision bounds.
    const startHeight = terrainH(x0, z0);
    const endHeight = terrainH(x1, z1);

    let minGroundHeight = Math.min(startHeight, endHeight);
    let maxGroundHeight = Math.max(startHeight, endHeight);

    for (let stoneIndex = 0; stoneIndex < stoneCount; stoneIndex++) {
      const t = (stoneIndex + 0.5) / stoneCount;

      const x = lerp(x0, x1, t);
      const z = lerp(z0, z1, t);
      const groundHeight = terrainH(x, z);

      minGroundHeight = Math.min(minGroundHeight, groundHeight);
      maxGroundHeight = Math.max(maxGroundHeight, groundHeight);

      for (let course = 0; course < courseCount; course++) {
        const stoneWidth = rnd(0.42, 0.66);
        const stoneHeight = courseHeight * rnd(0.85, 1.1);

        const stoneY = groundHeight - 0.08 + course * courseHeight;

        box(
          x + rnd(-0.06, 0.06),
          stoneY,
          z + rnd(-0.06, 0.06),
          stoneWidth,
          stoneHeight,
          rnd(0.42, 0.55),
          vary(color, 0.12),
          PAT.STONE,
          {
            ry: yaw + rnd(-0.12, 0.12),
          },
        );
      }
    }

    const centerX = (x0 + x1) / 2;
    const centerZ = (z0 + z1) / 2;
    const centerHeight = terrainH(centerX, centerZ);

    minGroundHeight = Math.min(minGroundHeight, centerHeight);
    maxGroundHeight = Math.max(maxGroundHeight, centerHeight);

    addColW(
      centerX,
      centerZ,
      length / 2,
      0.3,
      directionX,
      directionZ,
      minGroundHeight - 1,
      maxGroundHeight + height + 0.2,
    );
  }
}

// Harvest props

export function stook(x: number, z: number, scale = 1): void {
  assertPositive(scale, "Stook scale");

  const groundHeight = terrainH(x, z);

  const sheafCount = 6;
  const sheafOffset = 0.22 * scale;
  const initialAngle = rnd(0, TAU);

  for (let i = 0; i < sheafCount; i++) {
    const angle = initialAngle + (i / sheafCount) * TAU;

    const sheafX = x + Math.cos(angle) * sheafOffset;
    const sheafZ = z + Math.sin(angle) * sheafOffset;

    B.push(
      sheafX,
      groundHeight - 0.05 * scale,
      sheafZ,
      -angle + PI / 2,
      0,
      0.32,
    );

    try {
      cyl(
        0,
        0,
        0,
        0.13 * scale,
        0.09 * scale,
        0.95 * scale,
        6,
        vary(0xd8b860, 0.08),
        PAT.STRAW,
      );

      cyl(
        0,
        0.95 * scale,
        0,
        0.04 * scale,
        0.14 * scale,
        0.32 * scale,
        6,
        vary(0xe2c470, 0.08),
        PAT.STRAW,
      );
    } finally {
      B.pop();
    }
  }

  cyl(
    x,
    groundHeight + 0.85 * scale,
    z,
    0.05 * scale,
    0.3 * scale,
    0.35 * scale,
    7,
    0xc8a850,
    PAT.STRAW,
  );

  addCircW(
    x,
    z,
    0.45 * scale,
    groundHeight - 0.5 * scale,
    groundHeight + 1.2 * scale,
  );
}

// Standing stones

export function standingStone(
  x: number,
  z: number,
  height = 2.2,
  options: StandingStoneOptions = {},
): void {
  const widthScale = options.w ?? 0.85;

  assertPositive(height, "Standing stone height");
  assertPositive(widthScale, "Standing stone width scale");

  const groundHeight = terrainH(x, z);
  const color = options.c ?? 0x8e8c84;

  const yaw = options.ry ?? rnd(0, TAU);
  const pitch = rnd(-0.06, 0.06);
  const roll = rnd(-0.08, 0.08);

  B.push(x, groundHeight - 0.25, z, yaw, pitch, roll);

  try {
    sph(0, height * 0.5, 0, 0.55, vary(color, 0.08), PAT.ROCK, {
      det: 1,
      jit: 0.18,
      sx: widthScale,
      sy: height * 0.95,
      sz: 0.55,
      occ: 1,
    });

    const runeColor = options.rune;

    if (runeColor != null) {
      const runePattern = options.runePat ?? 0;
      const runeEmission = options.runeEm ?? -1.6;

      for (const side of [-1, 1]) {
        box(
          0,
          height * 0.62,
          side * 0.31,
          0.3,
          0.38,
          0.02,
          runeColor,
          runePattern,
          {
            em: runeEmission,
            occ: 0,
          },
        );
      }
    }
  } finally {
    B.pop();
  }

  addCircW(x, z, 0.55 * widthScale, groundHeight - 0.5, groundHeight + height);
}

// Braziers

export function brazier(x: number, z: number, options: BrazierOptions) {
  const height = options.h ?? 1.05;

  if (!Number.isFinite(height) || height <= 0.3) {
    throw new RangeError("Brazier height must be finite and greater than 0.3");
  }

  const groundHeight = options.y ?? terrainH(x, z);

  const legCount = 3;
  const legHeight = height - 0.3;
  const legRadius = 0.18;

  B.push(x, groundHeight, z, 0);

  try {
    // Stone foundation.
    cyl(0, 0, 0, 0.32, 0.38, 0.22, 8, 0x77746c, PAT.STONE);

    // Iron supports.
    for (let i = 0; i < legCount; i++) {
      const angle = (i / legCount) * TAU;

      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      box(
        cos * legRadius,
        0.22,
        sin * legRadius,
        0.05,
        legHeight,
        0.05,
        MET.iron,
        PAT.METAL,
        {
          rz: cos * 0.12,
          rx: -sin * 0.12,
        },
      );
    }

    // Iron fire basket.
    lathe(
      0,
      height - 0.12,
      0,
      [
        [0.001, 0],
        [0.16, 0],
        [0.34, 0.2],
        [0.36, 0.26],
        [0.001, 0.08],
      ],
      10,
      MET.iron,
      PAT.METAL,
    );
  } finally {
    B.pop();
  }

  addCircW(x, z, 0.36, groundHeight - 0.3, groundHeight + height);

  return kfire(
    options.id,
    options.kind ?? "hearth",
    x,
    groundHeight + height + 0.05,
    z,
    {
      s: options.s ?? 0.75,
      lit: options.lit,
      color: options.color,
      label: options.label,
      b: options.b ?? null,
    },
  );
}

// Wayfire pillars

export function wayfirePillar(id: string, x: number, z: number, label: string) {
  const groundHeight = terrainH(x, z);

  resetOutdoorBuilder(1);

  B.push(x, groundHeight, z, rnd(0, 1));

  try {
    // Foundation.
    cyl(0, -0.3, 0, 0.62, 0.72, 0.5, 8, 0x8a857c, PAT.STONE);

    // Pillar.
    cyl(0, 0.2, 0, 0.3, 0.38, 1.5, 8, 0x9a948a, PAT.STONE);

    const trimCount = 4;
    const trimRadius = 0.33;

    for (let i = 0; i < trimCount; i++) {
      const angle = (i * PI) / 2;

      box(
        Math.cos(angle) * trimRadius,
        0.7,
        Math.sin(angle) * trimRadius,
        0.06,
        0.6,
        0.06,
        0x6a665e,
        PAT.STONE,
        {
          ry: angle,
        },
      );
    }

    // Stone fire bowl.
    lathe(
      0,
      1.7,
      0,
      [
        [0.001, 0],
        [0.3, 0.02],
        [0.46, 0.22],
        [0.42, 0.26],
        [0.001, 0.12],
      ],
      10,
      0x6a665e,
      PAT.STONE,
    );

    // Sun-and-flame mark.
    box(0, 0.9, 0.36, 0.3, 0.3, 0.04, 0xd8b060, 0, {
      em: -1.2,
      occ: 0,
    });
  } finally {
    B.pop();
  }

  registerFireLandmark(x, groundHeight, z, {
    collisionRadius: 0.5,
    collisionHeight: 2,

    grassRadius: 1.4,

    mapRadius: 1.6,
    mapColor: "#ffcf7a",
  });

  return kfire(id, "wayfire", x, groundHeight + 1.95, z, {
    s: 0.8,
    label,
    wayfire: true,
  });
}

// Hill beacons

export function beaconHill(id: string, x: number, z: number, label: string) {
  const groundHeight = terrainH(x, z);

  resetOutdoorBuilder(1);

  B.push(x, groundHeight, z, rnd(0, TAU));

  try {
    const stoneCount = 10;
    const stoneRingRadius = 2.2;

    // Surrounding stone ring.
    for (let i = 0; i < stoneCount; i++) {
      const angle = (i / stoneCount) * TAU;

      sph(
        Math.cos(angle) * stoneRingRadius,
        0.05,
        Math.sin(angle) * stoneRingRadius,
        rnd(0.25, 0.4),
        vary(0x8a857c, 0.1),
        PAT.STONE,
        {
          det: 0,
          jit: 0.25,
          sy: 0.6,
        },
      );
    }

    // Stone foundation.
    cyl(0, -0.2, 0, 0.9, 1.05, 0.7, 8, 0x8a857c, PAT.STONE);

    // Wooden support.
    cyl(0, 0.5, 0, 0.12, 0.16, 2.2, 6, WOOD.dark, PAT.BARK);

    // Iron fire basket.
    lathe(
      0,
      2.5,
      0,
      [
        [0.001, 0],
        [0.25, 0],
        [0.6, 0.4],
        [0.64, 0.5],
        [0.001, 0.2],
      ],
      10,
      MET.iron,
      PAT.METAL,
    );

    const supportCount = 8;
    const supportRadius = 0.5;

    for (let i = 0; i < supportCount; i++) {
      const angle = (i / supportCount) * TAU;

      box(
        Math.cos(angle) * supportRadius,
        2.6,
        Math.sin(angle) * supportRadius,
        0.04,
        0.5,
        0.04,
        MET.iron,
        PAT.METAL,
        {
          ry: -angle,
          rz: 0.4,
        },
      );
    }
  } finally {
    B.pop();
  }

  registerFireLandmark(x, groundHeight, z, {
    collisionRadius: 1,
    collisionHeight: 2.5,

    grassRadius: 2.5,

    mapRadius: 2,
    mapColor: "#e8c27a",
  });

  return kfire(id, "beacon", x, groundHeight + 2.95, z, {
    s: 1.6,
    label,
    beacon: true,
  });
}
