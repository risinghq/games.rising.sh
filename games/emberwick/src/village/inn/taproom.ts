import { PI } from "../../core/shared.js";
import { candle } from "../../props/context.js";
import {
  armchair,
  bench,
  chair,
  roundTable,
  stool,
  table,
} from "../../props/furniture.js";
import { mug, plate, wallShelf } from "../../props/tableware.js";
import {
  banner,
  barrel,
  counter,
  crate,
  kegRack,
  painting,
  rug,
} from "../../props/interior_fixtures.js";
import { chandelier, plantPot } from "../../props/lights_plants.js";
import { fireplace } from "../room_props.js";

export function furnishInnTaproom() {
  fireplace(-6.75, 0.5, PI / 2, {
    w: 2.3,
    ch: 3.2,
    int: 10,
    pot: true,
    kf: "hearth_inn",
    label: "the Goose's hearth",
    memory: "inn",
  });
  painting(-7.13, 2.3, 0.5, PI / 2, 1.2, 0.7, 1);
  rug(-5.35, 0.5, PI / 2, 2.6, 1.7, 0x8a2f2a);
  armchair(-4.75, 1.1, -PI / 2 - 0.3, 0x7a2f2a);
  armchair(-4.75, -0.3, -PI / 2 + 0.3, 0x3a5a6a);
  counter(-3.6, -2.9, 0, 4.8);
  for (let i = 0; i < 4; i++) mug(-5.4 + i * 1.2, 1.05, -2.85);
  candle(-2.2, 1.05, -2.8, { light: true, int: 1.6 });
  kegRack(-5.6, -4.35, 0, 3);
  wallShelf(-2.6, 1.45, -4.55, 0, 2.6, "bottles");
  wallShelf(-2.6, 2.0, -4.55, 0, 2.6, "mugs");
  barrel(-1.5, -4.2);
  barrel(-0.8, -4.25, { h: 0.7, r: 0.26 });
  painting(-3.9, 2.45, -4.66, 0, 1.1, 0.6, 0);
  roundTable(-2.9, 1.5, 0.66);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + 0.4;
    stool(-2.9 + Math.cos(a) * 0.98, 1.5 + Math.sin(a) * 0.98);
  }
  candle(-2.9, 0.76, 1.5, { light: true });
  mug(-2.6, 0.76, 1.3);
  mug(-3.2, 0.76, 1.75);
  plate(-2.8, 0.76, 1.85, "bread");
  table(1.3, 1.45, 0, 2.5, 0.9, { cloth: 0xc9b98a });
  bench(1.3, 0.65, 0, 2.3);
  bench(1.3, 2.25, PI, 2.3);
  candle(1.3, 0.79, 1.45, { light: true });
  plate(0.5, 0.79, 1.3, "pie");
  plate(2.1, 0.79, 1.6, "apple");
  mug(0.9, 0.79, 1.7);
  mug(1.8, 0.79, 1.2);
  roundTable(2.9, -1.55, 0.6);
  chair(2.9, -2.5, 0);
  chair(1.95, -1.35, PI / 2);
  chair(3.85, -1.25, -PI / 2);
  candle(2.9, 0.76, -1.55, { light: true });
  mug(3.1, 0.76, -1.35);
  chandelier(-0.2, 2.72, 0.3, 0.7, 6, { int: 7 });
  banner(2.6, 1.3, -4.66, 0, 0.9, 1.6, 0x2e4a7a);
  barrel(-6.5, 4.1);
  barrel(-6.6, 3.3, { h: 0.7, r: 0.26 });
  crate(-5.8, 4.2, 0.3, 0.55);
  plantPot(-0.6, 4.25);
  plantPot(4.4, 4.2);
  wallShelf(4.2, 1.6, 4.55, PI, 1.4, "mixed");
}
