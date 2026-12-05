// Tree kinds. Each defines its variants through vegKind; the draw order keeps the seeded
// sequence stable.
import type * as THREE from "three";
import { PI, TAU, pick, rnd, shade, vary } from "../core/shared.js";
import { PAT } from "../core/materials/pattern_ids_uniforms.js";
import { B } from "../core/geometry/builder.js";
import { ball, box, cyl, sph } from "../core/geometry/primitives.js";
import { AUTUMN, GREENS } from "../world/vegetation_state.js";
import { vegKind } from "./instancing.js";
import { addBranches, addCanopy, addTrunk } from "./tree-parts.js";

export function defineOak(): void {
  vegKind("oak", 6, (variant) => {
    const palette: number[] =
      variant < 2
        ? [pick(GREENS)]
        : variant < 4
          ? [pick(GREENS), pick(AUTUMN)]
          : [pick(AUTUMN)];
    const trunkColor = vary(0x5e4532, 0.1);
    const trunkHeight = 2.3;
    addTrunk(trunkHeight, 0.3, 0.17, trunkColor);
    addBranches(trunkHeight, 1, trunkColor);
    addCanopy(trunkHeight, 1.35, palette);
    return {
      r: 0.32,
      h: 3,
      canopy: { y: trunkHeight + 0.8, c: palette[0]!, r: 1.6 },
    };
  });
}

export function defineMaple(): void {
  vegKind("maple", 4, (variant) => {
    const palette = [AUTUMN[variant % AUTUMN.length]!];
    const trunkColor = vary(0x5a4232, 0.1);
    const trunkHeight = 2.4;
    addTrunk(trunkHeight, 0.28, 0.16, trunkColor);
    addBranches(trunkHeight, 1, trunkColor);
    addCanopy(trunkHeight, 1.3, palette);
    return {
      r: 0.3,
      h: 3,
      canopy: { y: trunkHeight + 0.8, c: palette[0]!, r: 1.55 },
    };
  });
}

export function defineBirch(): void {
  vegKind("birch", 3, (variant) => {
    const trunkHeight = 3.0;
    const palette = [0xe0b23a, 0xd8a030, 0xc8b040];
    const barkColor = 0xd9d4c6;
    addTrunk(trunkHeight, 0.2, 0.12, barkColor);
    for (let i = 0; i < 4; i++) {
      box(0, rnd(0.4, trunkHeight - 0.3), 0, 0.26, 0.05, 0.26, 0x2a2a28, 0, {
        ry: rnd(0, 3),
      });
    }
    addBranches(trunkHeight, 1, barkColor);
    addCanopy(trunkHeight, 0.95, palette, 4, 1.25);
    return {
      r: 0.22,
      h: 3,
      canopy: { y: trunkHeight + 0.6, c: palette[variant % 3]!, r: 1.1 },
    };
  });
}

// A trunk and four tiers of cone-shaped boughs, each wider and lower than the last.
export function definePine(): void {
  vegKind("pine", 4, (variant) => {
    const needleColor = vary(pick([0x2f5a34, 0x355f37, 0x2a4f30]), 0.08);
    cyl(0, 0, 0, 0.14, 0.24, 2.2, 6, vary(0x5e4532, 0.1), PAT.BARK);
    for (let tier = 0; tier < 4; tier++) {
      const tierY = 1.0 + tier * 1.05;
      const tierRadius = 1.9 - tier * 0.38;
      cyl(
        0,
        tierY,
        0,
        0,
        tierRadius,
        1.9,
        7,
        shade(needleColor, 1 + tier * 0.06),
        PAT.LEAF,
        {
          sway: 0.45 + tier * 0.25,
          swayH: 1,
          r0: tier * 0.4 + variant,
        },
      );
    }
    return { r: 0.3, h: 3, canopy: { y: 3, c: 0x3a6a3a, r: 1.5, pine: 1 } };
  });
}

export function defineApple(): void {
  vegKind("apple", 3, (variant) => {
    const trunkColor = vary(0x5e4532, 0.1);
    const trunkHeight = 1.25;
    addTrunk(trunkHeight, 0.2, 0.12, trunkColor);
    addBranches(trunkHeight, 0.7, trunkColor);
    addCanopy(trunkHeight, 0.8, [0x5f8c38, 0x6a943c], 4);

    const fruitColor = variant === 2 ? 0xd8b030 : 0xc4302a;
    for (let i = 0; i < 9; i++) {
      const heading = rnd(0, TAU);
      const elevation = rnd(-0.2, 0.9);
      const ring = 0.85 * Math.cos(elevation);
      ball(
        Math.cos(heading) * ring,
        trunkHeight + 0.42 + Math.sin(elevation) * 0.8,
        Math.sin(heading) * ring,
        0.07,
        fruitColor,
        0,
        { sway: 0.7, ws: 6, hs: 4 },
      );
    }
    return {
      r: 0.22,
      h: 2.2,
      canopy: { y: trunkHeight + 0.5, c: 0x5f8c38, r: 1.0 },
    };
  });
}

// A leaning trunk under a flat crown, hung with many thin trailing fronds.
export function defineWillow(): void {
  const frondCount = 34;
  vegKind("willow", 3, () => {
    const trunkColor = vary(0x5a4a38, 0.1);
    const trunkHeight = 2.2;
    cyl(0, 0, 0, 0.22, 0.38, trunkHeight, 7, trunkColor, PAT.BARK, {
      rz: rnd(-0.12, 0.12),
    });
    for (let i = 0; i < 4; i++) {
      const heading = rnd(0, TAU);
      cyl(0, trunkHeight * 0.8, 0, 0.06, 0.12, 1.3, 5, trunkColor, PAT.BARK, {
        ry: heading,
        rz: 0.7,
      });
    }

    const leafColor = vary(0x7a9a4a, 0.08);
    const crownY = trunkHeight + 1.0;
    sph(0, crownY, 0, 1.5, leafColor, PAT.LEAF, {
      det: 1,
      jit: 0.2,
      sy: 0.5,
      sway: 0.5,
    });
    for (let i = 0; i < frondCount; i++) {
      const heading = (i / frondCount) * TAU + rnd(-0.1, 0.1);
      const ringRadius = rnd(1.1, 1.65);
      const length = rnd(1.3, 2.3);
      cyl(
        Math.cos(heading) * ringRadius,
        crownY - length,
        Math.sin(heading) * ringRadius,
        0.11,
        0.025,
        length,
        3,
        shade(leafColor, rnd(0.8, 1.15)),
        PAT.LEAF,
        {
          sway: 1.2,
          swayH: 1,
          rx: Math.sin(heading) * 0.12,
          rz: -Math.cos(heading) * 0.12,
        },
      );
    }
    return {
      r: 0.36,
      h: 3,
      canopy: { y: trunkHeight + 0.8, c: 0x8aa04a, r: 1.6 },
    };
  });
}

// A bare trunk with five crooked limbs, each forking once.
export function defineDeadTree(): void {
  vegKind("dead", 4, (variant) => {
    const trunkColor = vary(variant % 2 ? 0x4a4038 : 0x5e554a, 0.08);
    const trunkHeight = rnd(2.0, 3.0);
    cyl(0, 0, 0, 0.1, 0.24, trunkHeight, 6, trunkColor, PAT.BARK, {
      rz: rnd(-0.1, 0.1),
    });
    for (let i = 0; i < 5; i++) {
      const heading = rnd(0, TAU);
      const limbY = trunkHeight * rnd(0.4, 0.95);
      const limbLength = rnd(0.6, 1.5);
      B.push(0, limbY, 0, heading, 0, rnd(0.6, 1.1));
      cyl(0, 0, 0, 0.02, 0.07, limbLength, 5, trunkColor, PAT.BARK);
      cyl(
        0,
        limbLength * 0.7,
        0,
        0.01,
        0.035,
        limbLength * 0.5,
        4,
        trunkColor,
        PAT.BARK,
        {
          rz: rnd(-0.8, 0.8),
        },
      );
      B.pop();
    }
    return { r: 0.22, h: 3 };
  });
}

export function defineHawthorn(): void {
  vegKind("hawthorn", 3, (variant) => {
    const trunkColor = vary(0x4e3e30, 0.1);
    cyl(0, 0, 0, 0.1, 0.18, 1.2, 6, trunkColor, PAT.BARK, {
      rz: 0.25,
      rx: 0.1,
    });
    cyl(0.3, 1.1, 0, 0.05, 0.09, 0.9, 5, trunkColor, PAT.BARK, { rz: -0.6 });

    const leafColor = vary(variant === 2 ? 0x8a7a3a : 0x5a7a34, 0.1);
    for (let i = 0; i < 3; i++) {
      sph(
        rnd(-0.4, 0.9),
        1.5 + rnd(0, 0.5),
        rnd(-0.5, 0.5),
        rnd(0.6, 0.85),
        leafColor,
        PAT.LEAF,
        {
          det: 1,
          jit: 0.25,
          sy: 0.7,
          sway: 0.4,
        },
      );
    }
    const berryColor = variant === 1 ? 0xf2ece0 : 0xb8282a;
    for (let i = 0; i < 12; i++) {
      ball(
        rnd(-0.7, 1.2),
        1.4 + rnd(0, 0.8),
        rnd(-0.8, 0.8),
        0.05,
        berryColor,
        0,
        {
          ws: 5,
          hs: 4,
        },
      );
    }
    return { r: 0.2, h: 2, canopy: { y: 1.8, c: 0x5a7a34, r: 1.0 } };
  });
}

// The wood that went cold: black, bare and twisted, with a few clots of dead violet leaves, grey
// moss, and pale fungus that glows on the trunks after dark.
export function defineGloamTree(): void {
  vegKind("gloam", 5, () => {
    const trunkColor = vary(0x241e26, 0.12);
    const trunkHeight = rnd(3.4, 4.8);
    const lean = rnd(-0.12, 0.12);
    B.push(0, 0, 0, 0, lean, 0);

    cyl(0, 0, 0, 0.24, 0.5, trunkHeight * 0.55, 7, trunkColor, PAT.BARK);
    cyl(
      0,
      trunkHeight * 0.55 - 0.05,
      0,
      0.12,
      0.25,
      trunkHeight * 0.47,
      6,
      trunkColor,
      PAT.BARK,
      {
        rz: rnd(-0.18, 0.18),
        rx: rnd(-0.12, 0.12),
      },
    );
    addGloamRoots(trunkColor);
    const limbTips = addGloamLimbs(trunkHeight, trunkColor);
    addGloamFoliage(limbTips);
    addGloamFungus(trunkHeight);

    B.pop();
    return { r: 0.45, h: 4, canopy: { y: trunkHeight, c: 0x3a2a4e, r: 1.2 } };
  });
}

function addGloamRoots(color: THREE.ColorRepresentation): void {
  for (let i = 0; i < 4; i++) {
    const heading = (i / 4) * TAU + rnd(-0.3, 0.3);
    B.push(0, 0.05, 0, heading);
    cyl(0.3, 0, 0, 0.12, 0.3, 0.9, 5, color, PAT.BARK, { rz: -1.25 });
    B.pop();
  }
}

// Bare limbs reaching up and out, each with a crooked twig or two. Returns each limb's tip.
function addGloamLimbs(
  trunkHeight: number,
  color: THREE.ColorRepresentation,
): [number, number, number][] {
  const limbCount = 7;
  const tips: [number, number, number][] = [];
  for (let i = 0; i < limbCount; i++) {
    const heading = (i / limbCount) * TAU + rnd(-0.35, 0.35);
    const limbY = trunkHeight * rnd(0.5, 0.95);
    const length = rnd(1.3, 2.3);
    const tilt = rnd(0.55, 1.0);
    B.push(0, limbY, 0, heading, 0, tilt);
    cyl(0, 0, 0, 0.025, 0.1, length, 5, color, PAT.BARK);
    for (let twig = 0; twig < 2; twig++) {
      cyl(
        0,
        length * rnd(0.45, 0.85),
        0,
        0.01,
        0.04,
        length * rnd(0.35, 0.6),
        4,
        color,
        PAT.BARK,
        {
          rz: rnd(-0.9, 0.9),
          rx: rnd(-0.5, 0.5),
        },
      );
    }
    B.pop();
    tips.push([
      -Math.cos(heading) * Math.sin(tilt) * length,
      limbY + Math.cos(tilt) * length,
      Math.sin(heading) * Math.sin(tilt) * length,
    ]);
  }
  return tips;
}

// Three clots of dead violet leaves on every other limb, and six strands of grey moss.
function addGloamFoliage(limbTips: [number, number, number][]): void {
  const leafPalette = [0x2e2440, 0x3a2a4e, 0x26323a];
  for (let i = 0; i < 3; i++) {
    const [x, y, z] = limbTips[i * 2]!;
    sph(
      x * 0.8,
      y - 0.2,
      z * 0.8,
      rnd(0.45, 0.75),
      vary(pick(leafPalette), 0.12),
      PAT.LEAF,
      {
        det: 1,
        jit: 0.3,
        sy: 0.7,
        sway: 0.35,
      },
    );
  }
  for (let i = 0; i < 6; i++) {
    const [x, y, z] = pick(limbTips);
    cyl(
      x * 0.7,
      y - rnd(0.9, 1.6),
      z * 0.7,
      0.025,
      0.06,
      rnd(0.8, 1.4),
      4,
      0x6a6a62,
      PAT.NOISE,
      {
        sway: 0.9,
        swayH: 1,
      },
    );
  }
}

// Four pale shelf fungi on the trunk. They glow after dark.
function addGloamFungus(trunkHeight: number): void {
  for (let i = 0; i < 4; i++) {
    const heading = rnd(0, TAU);
    const fungusY = rnd(0.4, trunkHeight * 0.6);
    B.push(
      Math.cos(heading) * 0.34,
      fungusY,
      Math.sin(heading) * 0.34,
      -heading + PI / 2,
    );
    cyl(0, 0, 0, 0.17, 0.05, 0.06, 7, 0x7ae8d8, 0, { em: -2.4, occ: 0 });
    B.pop();
  }
}
