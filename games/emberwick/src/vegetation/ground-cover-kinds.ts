// Shrubs, reeds, toadstools, stones and stubble. The draw order keeps the seeded sequence stable.
import { R, pick, rnd, vary } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { ball, cyl, lathe, sph } from "../core/geometry/primitives.js";
import { vegKind } from "./instancing.js";
import {
  defineApple,
  defineBirch,
  defineDeadTree,
  defineGloamTree,
  defineHawthorn,
  defineMaple,
  defineOak,
  definePine,
  defineWillow,
} from "./tree-kinds.js";

function defineBush(): void {
  const leafColors = [0x4a7a32, 0x5a8a36, 0x6a8a3a, 0x8a7a32];
  const BERRY_VARIANT = 3;
  vegKind("bush", 4, (variant) => {
    const leafColor = vary(leafColors[variant]!, 0.1);
    for (let i = 0; i < 3; i++) {
      sph(
        rnd(-0.4, 0.4),
        0.35,
        rnd(-0.4, 0.4),
        rnd(0.45, 0.65),
        vary(leafColor, 0.08),
        PAT.LEAF,
        {
          det: 1,
          jit: 0.2,
          sway: 0.25,
          sy: 0.75,
        },
      );
    }
    if (variant === BERRY_VARIANT) {
      for (let i = 0; i < 6; i++) {
        ball(
          rnd(-0.5, 0.5),
          rnd(0.4, 0.7),
          rnd(-0.5, 0.5),
          0.05,
          pick([0xc8302a, 0x9b5ad8]),
          0,
          {
            ws: 5,
            hs: 4,
          },
        );
      }
    }
    return {};
  });
}

function defineHedge(): void {
  const BERRY_VARIANT = 2;
  vegKind("hedge", 3, (variant) => {
    const leafColor = vary(0x3f6a2e, 0.1);
    for (let i = 0; i < 4; i++) {
      sph(
        rnd(-0.9, 0.9),
        0.55 + rnd(-0.1, 0.25),
        rnd(-0.25, 0.25),
        rnd(0.55, 0.75),
        vary(leafColor, 0.1),
        PAT.LEAF,
        { det: 1, jit: 0.2, sway: 0.2, sy: 0.85 },
      );
    }
    if (variant === BERRY_VARIANT) {
      for (let i = 0; i < 8; i++) {
        ball(rnd(-1, 1), rnd(0.5, 1.1), rnd(-0.4, 0.4), 0.045, 0xb8282a, 0, {
          ws: 5,
          hs: 4,
        });
      }
    }
    return { r: 0.7, h: 1.4 };
  });
}

function defineGorse(): void {
  vegKind("gorse", 2, (variant) => {
    for (let i = 0; i < 3; i++) {
      sph(
        rnd(-0.35, 0.35),
        0.3,
        rnd(-0.35, 0.35),
        rnd(0.35, 0.5),
        vary(0x4a5a2a, 0.1),
        PAT.LEAF,
        {
          det: 0,
          jit: 0.25,
          sy: 0.8,
        },
      );
    }
    const flowerColor = variant ? 0xf2c030 : 0xe8a820;
    for (let i = 0; i < 16; i++) {
      ball(
        rnd(-0.5, 0.5),
        rnd(0.2, 0.7),
        rnd(-0.5, 0.5),
        0.045,
        flowerColor,
        0,
        { ws: 4, hs: 3 },
      );
    }
    return {};
  });
}

// Nine stems, each swaying, about half with a brown seed head.
function defineReeds(): void {
  vegKind("reeds", 3, () => {
    for (let i = 0; i < 9; i++) {
      const x = rnd(-0.6, 0.6);
      const z = rnd(-0.6, 0.6);
      const height = rnd(0.9, 1.7);
      cyl(x, -0.3, z, 0.012, 0.022, height + 0.3, 4, vary(0x6a7a3a, 0.1), 0, {
        sway: 0.6,
        swayH: 1,
        rx: rnd(-0.12, 0.12),
        rz: rnd(-0.12, 0.12),
      });
      if (R() < 0.55)
        cyl(x, height * 0.72, z, 0.035, 0.035, 0.22, 5, 0x5a3a22, 0, {
          sway: 0.6,
        });
    }
    return {};
  });
}

// Glowing toadstools of the Gloamwood: four on a patch, each a stalk under a lathed cap.
function defineGloamToadstools(): void {
  const capColors = [0x2aa890, 0x5a48c8, 0x3a8ab8];
  vegKind("shrooms", 3, (variant) => {
    const capColor = capColors[variant]!;
    for (let i = 0; i < 4; i++) {
      const x = rnd(-0.45, 0.45);
      const z = rnd(-0.45, 0.45);
      const stalkHeight = rnd(0.1, 0.3);
      const capRadius = stalkHeight * rnd(0.4, 0.6);
      cyl(
        x,
        -0.02,
        z,
        capRadius * 0.22,
        capRadius * 0.3,
        stalkHeight,
        6,
        0x8a8478,
        0,
        { occ: 0 },
      );
      lathe(
        x,
        stalkHeight - 0.02,
        z,
        [
          [0.001, 0],
          [capRadius, 0.02],
          [capRadius * 0.85, capRadius * 0.45],
          [capRadius * 0.4, capRadius * 0.75],
          [0.001, capRadius * 0.8],
        ],
        9,
        capColor,
        0,
        { em: -0.9, occ: 0 },
      );
    }
    return {};
  });
}

function defineStone(): void {
  const PALE_VARIANT = 3;
  vegKind("stone", 4, (variant) => {
    const stoneColor = variant === PALE_VARIANT ? 0xa8a49a : 0x8a8a84;
    sph(0, 0.1, 0, 0.6, vary(stoneColor, 0.12), PAT.ROCK, {
      det: 0,
      jit: 0.3,
      sy: 0.6,
    });
    return { r: 0.4, h: 1 };
  });
}

// Cut stalks in the Long Field.
function defineStubble(): void {
  vegKind("stubble", 2, () => {
    for (let i = 0; i < 8; i++) {
      cyl(
        rnd(-0.25, 0.25),
        0,
        rnd(-0.25, 0.25),
        0.012,
        0.018,
        rnd(0.12, 0.26),
        4,
        vary(0xc8b070, 0.12),
        0,
      );
    }
    return {};
  });
}

// Registration order is the seeded draw order; do not reorder.
export function defineVegKinds() {
  defineOak();
  defineMaple();
  defineBirch();
  definePine();
  defineApple();
  defineWillow();
  defineDeadTree();
  defineHawthorn();
  defineGloamTree();
  defineBush();
  defineHedge();
  defineGorse();
  defineReeds();
  defineGloamToadstools();
  defineStone();
  defineStubble();
}
