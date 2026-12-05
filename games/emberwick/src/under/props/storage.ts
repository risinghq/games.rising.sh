// ---- underground props: wine, barrels and hanging meat ----------------------------------
import type { CoreVec2 } from "../../core/shared.js";
import { PI, R, pick, shade, vary } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern_ids_uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box, cyl, lathe } from "../../core/geometry/primitives.js";
import { colBox } from "../../core/physics.js";
import { MET, WOOD, gy } from "../../props/context.js";
import { occluding } from "./scope.js";

const WINE_BOTTLE_COLORS = [0x1f3a24, 0x3a1218, 0x2a2a14, 0x4a2410];
const WINE_SLOT_SIZE = 0.3;
const WINE_RACK_EMPTY_CHANCE = 0.18;
const WINE_BOTTLE_HALF_SPACING = 0.06;
const BARREL_SPACING = 0.78;
const BARREL_TIER_HEIGHT = 0.72;
const BARREL_PROFILE: CoreVec2[] = [
  [0.001, 0],
  [0.27, 0],
  [0.33, 0.22],
  [0.35, 0.45],
  [0.33, 0.68],
  [0.27, 0.9],
  [0.001, 0.9],
];
const BARREL_HOOP_HEIGHTS = [0.12, 0.78];
const MEAT_SPACING = 0.4;
const HAM_PROFILE: CoreVec2[] = [
  [0.001, 0],
  [0.08, 0.05],
  [0.14, 0.3],
  [0.1, 0.55],
  [0.04, 0.62],
  [0.001, 0.62],
];

interface RegionWineRackOpts {
  empty?: number;
}

// A lattice of shelves with a pair of bottles lying in most slots.
export function wineRack(
  x: number,
  z: number,
  ry: number,
  w = 1.8,
  h = 2.0,
  o: RegionWineRackOpts = {},
) {
  const emptyChance = o.empty ?? WINE_RACK_EMPTY_CHANCE;
  const columns = Math.max(2, Math.round(w / WINE_SLOT_SIZE));
  const rows = Math.max(2, Math.round(h / WINE_SLOT_SIZE));
  const columnWidth = w / columns;
  const rowHeight = h / rows;
  B.push(x, 0, z, ry);
  occluding(() => {
    box(0, 0, -0.18, w, h, 0.04, shade(WOOD.dark, 0.8), PAT.PLANK);
    for (let i = 0; i <= columns; i++) {
      box(-w / 2 + i * columnWidth, 0, 0, 0.04, h, 0.36, WOOD.mid, PAT.PLANK);
    }
    for (let j = 0; j <= rows; j++) {
      box(0, j * rowHeight - 0.02, 0, w, 0.04, 0.36, WOOD.mid, PAT.PLANK);
    }
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < rows; j++) {
        if (R() < emptyChance) continue;
        const glass = pick(WINE_BOTTLE_COLORS);
        for (const side of [-1, 1]) {
          const bottleX =
            -w / 2 + (i + 0.5) * columnWidth + side * WINE_BOTTLE_HALF_SPACING;
          cyl(
            bottleX,
            j * rowHeight + 0.07,
            0.12,
            0.045,
            0.045,
            0.28,
            7,
            glass,
            PAT.METAL,
            {
              rx: PI / 2 + 0.02,
            },
          );
        }
      }
    }
  });
  colBox(0, 0, w, 0.4, 0, h);
  B.pop();
}

// Rows of barrels lying on timber cradles, stacked `tiers` high.
export function barrelRack(x: number, z: number, ry: number, n = 3, tiers = 2) {
  const length = n * BARREL_SPACING;
  const stackHeight = tiers * BARREL_TIER_HEIGHT;
  B.push(x, gy(x, z), z, ry);
  occluding(() => {
    for (let tier = 0; tier < tiers; tier++) {
      const y = tier * BARREL_TIER_HEIGHT;
      for (const side of [-1, 1])
        box(0, y, side * 0.32, length + 0.1, 0.1, 0.1, WOOD.dark, PAT.PLANK);
      for (let i = 0; i < n; i++) {
        const barrelX = -length / 2 + (i + 0.5) * BARREL_SPACING;
        B.push(barrelX, y + 0.1 + 0.33, -0.45, 0, PI / 2);
        lathe(0, 0, 0, BARREL_PROFILE, 12, vary(WOOD.mid, 0.08), PAT.BARK, {
          uvs: 0.5,
        });
        for (const hoopY of BARREL_HOOP_HEIGHTS) {
          cyl(0, hoopY, 0, 0.33, 0.33, 0.04, 12, MET.iron, PAT.METAL);
        }
        B.pop();
        box(barrelX, y + 0.38, 0.47, 0.05, 0.08, 0.06, MET.brass, PAT.METAL);
      }
    }
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        box(
          end * (length / 2 + 0.02),
          0,
          side * 0.32,
          0.1,
          stackHeight + 0.1,
          0.1,
          WOOD.dark,
          PAT.PLANK,
        );
      }
    }
  });
  colBox(0, 0, length + 0.2, 1.0, 0, stackHeight + 0.6);
  B.pop();
}

// A beam with `n` hooks; hams and strings of sausages hang from them in turn.
export function hangingMeat(x: number, y: number, z: number, n = 3, ry = 0) {
  B.push(x, y, z, ry);
  box(0, 0, 0, n * MEAT_SPACING + 0.3, 0.08, 0.08, WOOD.dark, PAT.PLANK);
  for (let i = 0; i < n; i++) {
    const hookX = -n * 0.2 + 0.2 + i * MEAT_SPACING;
    box(hookX, -0.25, 0, 0.012, 0.25, 0.012, 0x8a7a5a);
    if (i % 2) {
      lathe(hookX, -0.85, 0, HAM_PROFILE, 8, 0x8a3a2a, PAT.NOISE);
    } else {
      for (let link = 0; link < 4; link++) {
        const offset = link - 1.5;
        cyl(
          hookX + offset * 0.04,
          -0.7 + link * 0.03,
          0,
          0.025,
          0.025,
          0.42,
          5,
          0x7a3a22,
          PAT.NOISE,
          {
            rz: offset * 0.08,
          },
        );
      }
    }
  }
  B.pop();
}
