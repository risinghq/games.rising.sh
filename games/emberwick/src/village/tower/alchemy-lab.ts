import { col, pick, rnd } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { cyl, sph } from "../../core/geometry/primitives.js";
import { SPARKLES, WOOD, light } from "../../props/context.js";
import { table } from "../../props/furniture.js";
import { potion, wallShelf } from "../../props/tableware.js";
import { barrel, crate, rug, sack } from "../../props/interior-fixtures.js";
import { lanternHang } from "../../props/lights-plants.js";
import { cauldron } from "../../props/specialty-fixtures.js";
import type { Building } from "../../core/geometry/building-state.js";
import { hangingHerbs } from "../room-props.js";
import { TOWER_FLOOR, towerWallPos } from "./dimensions.js";

export function furnishAlchemyLab(b: Building) {
  cauldron(0.35, -0.45, {
    c: 0x5ae07a,
    kf: "cauldron",
    label: "the fire under the cauldron",
  });
  for (const k of [4, 5, 6]) {
    const [x, z, a] = towerWallPos(k, 0.15);
    wallShelf(x, 1.25, z, a, 1.6, "bottles");
    wallShelf(x, 1.8, z, a, 1.6, "bottles");
  }
  addPotionTable();
  addGlowingCrystals(b);
  barrel(-1.25, -3.0, { h: 0.8, r: 0.28 });
  crate(1.0, 3.0, 0.5, 0.5);
  sack(1.25, 2.3, 0.4);
  rug(0.35, -0.45, 0, 2.6, 2.6, 0x3a2a5a);
  hangingHerbs(0.4, 3.4, 1.2, 5);
  lanternHang(0.6, 2.9, 1.4, { night: 0, int: 3, range: 6, chain: 0.4 });
}

function addPotionTable() {
  const [x, z, a] = towerWallPos(4, 0.45);
  table(x, z, a, 1.5, 0.7, { c: WOOD.dark });
  B.push(x, 0, z, a);
  for (let i = 0; i < 4; i++) {
    potion(
      -0.5 + i * 0.32,
      0.79,
      0,
      pick([0xd83a8a, 0x3ad8c8, 0xd8c83a, 0x8a3ad8]),
    );
  }
  B.pop();
}

// A cluster of violet crystals on a stone plinth, lit and sparkling.
function addGlowingCrystals(b: Building) {
  const [x, z, a] = towerWallPos(1, 0.5);
  B.push(x, 0, z, a);
  for (let i = 0; i < 7; i++) {
    cyl(
      rnd(-0.35, 0.35),
      0,
      rnd(-0.2, 0.2),
      0,
      rnd(0.07, 0.13),
      rnd(0.4, 0.9),
      5,
      0xb07aff,
      0,
      {
        em: 1.6,
        rx: rnd(-0.3, 0.3),
        rz: rnd(-0.3, 0.3),
        occ: 0,
      },
    );
  }
  sph(0, 0, 0, 0.35, 0x5a5a64, PAT.STONE, { det: 0, sy: 0.4 });
  B.pop();
  light(x, 0.8, z, {
    color: 0xa070ff,
    int: 4,
    range: 6,
    glow: 1.0,
    flick: 0.05,
  });
  SPARKLES.push({
    p: B.wp(x, 0.6, z),
    r: 0.5,
    c: col(0xc8a0ff),
    rate: 3,
    b,
    f: TOWER_FLOOR.alchemyLab,
  });
}
