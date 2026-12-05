import { bench } from "../../props/furniture.js";
import { barrel, crate } from "../../props/interior_fixtures.js";
import { plantPot } from "../../props/lights_plants.js";
import { hayBale } from "../../props/specialty_fixtures.js";
import { cart, jackOLantern } from "../../props/outdoor.js";

export function furnishInnYard() {
  bench(3.0, 5.65, 0, 1.8);
  bench(-6.2, 5.65, 0, 1.6);
  barrel(6.7, 5.6);
  barrel(7.25, 5.0, { h: 0.7, r: 0.26 });
  crate(6.0, 5.75, 0.4, 0.5);
  plantPot(-3.8, 5.55);
  plantPot(-1.2, 5.55);
  cart(10.6, 1.5, 0.2);
  hayBale(9.9, -2.4, 0.3);
  jackOLantern(9.6, -1.6, 0.26, 0.4, 0.5);
}
