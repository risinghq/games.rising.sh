import { PI } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern_ids_uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { box, cyl, lathe } from "../../core/geometry/primitives.js";
import { colBox, colCirc } from "../../core/physics.js";
import { MET, WOOD, candle, fire } from "../../props/context.js";
import {
  bed,
  bench,
  chair,
  dresser,
  nightstand,
  table,
  wardrobe,
} from "../../props/furniture.js";
import { chest, painting, rug } from "../../props/interior_fixtures.js";
import { plantPot, wallLantern } from "../../props/lights_plants.js";

export function furnishInnGuestRooms() {
  rug(-0.5, 3.35, 0, 11.0, 1.0, 0x6a2a4a);
  bench(-5.6, 4.32, PI, 1.4, { back: true });
  plantPot(4.9, 4.25);
  wallLantern(-2.1, 1.75, 1.98, 0, { night: 0, int: 3, range: 6 });
  wallLantern(1.4, 1.75, 1.98, 0, { night: 0, int: 3, range: 6 });
  painting(-2.0, 1.3, 4.66, PI, 0.8, 0.55, 2);
  furnishInnRoom1();
  furnishInnRoom2();
  furnishInnRoom3();
}

function furnishInnRoom1() {
  box(-6.85, 0, 0.5, 0.7, 2.85, 1.3, 0x8e877c, PAT.STONE);
  {
    B.push(-6.32, 0, 0.5, PI / 2); // a little iron grate against the chimney breast, gone cold
    box(0, 0, 0, 0.8, 0.12, 0.42, MET.iron, PAT.METAL);
    for (let i = 0; i < 5; i++)
      box(-0.32 + i * 0.16, 0.12, 0.2, 0.03, 0.34, 0.03, MET.iron, PAT.METAL);
    box(0, 0.44, 0.2, 0.7, 0.04, 0.04, MET.iron, PAT.METAL);
    fire(0, 0.12, 0, 0.5, {
      kf: "grate_basil",
      lit: false,
      int: 5,
      range: 6,
      label: "Sir Basil\u2019s grate",
    });
    colBox(0, 0, 0.85, 0.5, 0, 0.6);
    B.pop();
  }
  bed(-5.3, -3.55, 0, { blanket: 0x7a2a3a });
  nightstand(-4.2, -4.4, 0, { light: true });
  wardrobe(-3.35, -4.35, 0);
  chest(-5.3, -1.95, 0);
  rug(-4.9, -0.75, 0, 2.2, 1.5, 0x3a5a7a);
}

function furnishInnRoom2() {
  bed(-1.55, -3.55, 0, { w: 0.95, blanket: 0x3a6a4a });
  bed(0.95, -3.55, 0, { w: 0.95, blanket: 0x7a6a2a });
  nightstand(-0.3, -4.4, 0, { light: true });
  dresser(-0.3, 1.45, PI);
  rug(-0.3, -1.2, 0, 2.6, 1.4, 0x7a4a2a);
}

function furnishInnRoom3() {
  bed(3.3, -3.55, 0, { blanket: 0x2a3a6a });
  table(3.1, 0.95, 0, 1.1, 0.6);
  chair(3.1, 0.4, 0);
  candle(3.4, 0.78, 1.05, { light: true });
  box(3.0, 0.78, 0.95, 0.3, 0.02, 0.22, 0xefe4c8, 0);
  B.push(6.4, 0, -3.55, 0);
  lathe(
    0,
    0,
    0,
    [
      [0.001, 0],
      [0.55, 0],
      [0.62, 0.55],
      [0.6, 0.58],
      [0.001, 0.58],
    ],
    14,
    WOOD.mid,
    PAT.BARK,
  );
  cyl(0, 0.48, 0, 0.56, 0.56, 0.02, 14, 0x8ab8c8, 0);
  for (const t of [0.12, 0.42])
    cyl(0, t, 0, 0.6, 0.6, 0.04, 14, MET.iron, PAT.METAL);
  colCirc(0, 0, 0.62, 0, 0.6);
  B.pop();
}
