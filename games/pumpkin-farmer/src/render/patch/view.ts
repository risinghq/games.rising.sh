// Normalises a sim row for drawing. Tolerates missing fields, so fixtures and the title diorama work too.
import { VARIETY } from "../kit.js";
import { own } from "../../sim/util.js";
import type { PatchRowStock } from "../../sim/state.js";
import { yieldOf } from "./constants.js";
import type { RowLike, RowView } from "./types.js";

// what the title screen shows: the prototype's full, ripe patch
export const DEMO_ROWS: RowLike[] = [
  "classic",
  "white",
  "classic",
  "blue",
  "mini",
  "cinderella",
  "warty",
].map((v) => {
  const n = Math.round(yieldOf(v) * 0.62);
  return {
    open: true,
    variety: v,
    plantedDay: 70,
    progress: 130,
    stage: "ripe",
    stock: { green: 0, prime: n, soft: 0, rotten: 0 },
    by: { [v]: { green: 0, prime: n, soft: 0 } },
    health: 1,
  };
});

export function view(row: RowLike | null): RowView {
  const v = row?.variety && own(VARIETY, row.variety) ? row.variety : null;
  const planted = !!v && row?.plantedDay != null;
  const prog = planted ? (row?.progress ?? 0) : 0;
  const stock: PatchRowStock = row?.stock || {
    green: 0,
    prime: 0,
    soft: 0,
    rotten: 0,
  };
  const by =
    row?.by && Object.keys(row.by).length
      ? row.by
      : v
        ? {
            [v]: {
              green: stock.green || 0,
              prime: stock.prime || 0,
              soft: stock.soft || 0,
            },
          }
        : {};
  return {
    open: row?.open !== false,
    v,
    planted,
    prog,
    by,
    rotten: stock.rotten || 0,
    health: row?.health ?? 1,
    bugs: row?.bugs ?? 0,
    mildew: row?.mildew ?? 0,
    shiny: !!row?.shiny,
    done: row?.stage === "done",
    late: !!row?.late && row?.stage !== "ripe" && row?.stage !== "done",
    plan: row?.plan?.variety || null,
    set: row?.set || 0,
    furrow: false,
    flag: null,
    grazed: 0,
  };
}
