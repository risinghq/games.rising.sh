// Bots: shopping in an investment order.
import { T } from "../tuning.js";
import type { State } from "../types.js";
import type { ItemId } from "../state.js";
import { EC } from "./ctx.js";
import { forYear, has } from "./owned.js";

// ------------------------------------------------------------ bots: shopping in an investment order
// Each policy shops down its own order (design §14 "Investment orders": Operator hires and handling, Showman crowds and
// minis, Grower the giant and the rows), buying whatever it can afford while keeping back next spring's running costs.
// The Balanced player buys the whole catalogue in its own order and hires only Dez, once the crowds outgrow Gran's till: it
// restocks, cuts, squishes and keeps watch itself, so the other hires cost it more than they earn (economy.test.js).
export const SHOP_ORDER = {
  balanced: [
    "row5",
    "irrigation",
    "wagons",
    "loft",
    "compost",
    "tape",
    "hive",
    "shadeMotor",
    "row6",
    "gravel",
    "dez",
    "soaker",
    "billboard",
    "floodlights",
    "plot2",
    "ring",
    "row7",
    "cables",
    "clubdb",
  ],
  // the Operator runs the farm through staff (Dez at the till, Bea in the barn: it hires instead of minding the stand, see
  // bots.js), then handling. It squishes its own bugs and works its own lot, so the Ladybug Lady and Howie would be paid twice.
  operator: [
    "row5",
    "dez",
    "bea",
    "wagons",
    "loft",
    "row6",
    "irrigation",
    "gravel",
    "compost",
    "shadeMotor",
    "hive",
    "tape",
    "row7",
    "floodlights",
    "billboard",
    "soaker",
    "plot2",
    "ring",
    "cables",
    "clubdb",
  ],
  // the Showman grows the crowd and the kids' row: compost, hives, rows, the billboard early (and Hal's radio on big weekends)
  showman: [
    "compost",
    "hive",
    "row5",
    "wagons",
    "billboard",
    "row6",
    "gravel",
    "tape",
    "loft",
    "irrigation",
    "row7",
    "shadeMotor",
    "floodlights",
    "soaker",
    "plot2",
    "ring",
    "cables",
    "clubdb",
  ],
  // the Grower puts the giant first: rows for the money, then the giant's gear (and Grange pollen every winter)
  grower: [
    "row5",
    "shadeMotor",
    "tape",
    "row6",
    "soaker",
    "plot2",
    "cables",
    "clubdb",
    "ring",
    "row7",
    "floodlights",
    "mavis",
    "compost",
    "hive",
    "irrigation",
    "loft",
    "wagons",
    "gravel",
    "billboard",
  ],
  novice: ["row5", "wagons"],
} satisfies Record<string, ItemId[]>;
export type ShopPlan = keyof typeof SHOP_ORDER;
/**
 * What next year costs before October brings money in: seed, water and sprays for every open row (plus rows being bought
 * now), the giant's feed for every plot, and some slack (T.economy.botRunning). The shopping bots keep this back.
 */
export function springCosts(s: State, { rows: extra = 0, plot2 = false } = {}) {
  const B = EC.botRunning,
    rows =
      (s.patch?.rows?.filter((r) => r.open).length ?? T.patch.openY1) + extra;
  const plots = plot2 || has(s, "plot2", forYear(s)) ? 2 : 1;
  return B.base + B.perRow * rows + B.perPlot * plots;
}
