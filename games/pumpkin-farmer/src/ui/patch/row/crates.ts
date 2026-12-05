// October's four crates on top of the Row sheet, live with the row's ripe window while choosing.
import { crateRow, fillCrates } from "../../shelf.js";
import * as P from "../../../sim/patch.js";
import type { State } from "../../../sim/types.js";
import type { Api } from "../../types.js";
import { live } from "../shared.js";
import { ui, tableMode } from "./state.js";

let crateNode: HTMLElement | null = null;

const swapFor = (s: State) =>
  tableMode(s) && ui.day != null
    ? { row: ui.row, proj: P.ghost(s, ui.variety, ui.day) }
    : null;

const selCrate = (s: State, sh: P.Crate[]) => {
  const ts = ui.span ? [ui.span[0]] : P.rowTargets(s, ui.row);
  return ts.length
    ? (ts[0] ?? -1)
    : (sh.slice().sort((a, b) => a.met - b.met)[0]?.i ?? -1);
};

// [B] years 2+ on the Table: last October's share of each weekend's wants that sold, big and small (rulings R13: a faint ghost)
function lastOct(s: State) {
  const o = s.patch.lastReport?.oct;
  if (s.clock.year < 2 || !o || !tableMode(s)) return null;
  return o.map((x): [number | null, number | null] => [
    x.big + x.missBig ? x.big / (x.big + x.missBig) : null,
    x.small + x.missSmall ? x.small / (x.small + x.missSmall) : null,
  ]);
}

const pulseCrates = (s: State) =>
  P.lessonStep(s) === "row1" && ui.row === 0 && ui.span?.[0] !== 0
    ? [0]
    : ui.ask?.span
      ? [ui.ask.span[0]]
      : [];

export function renderCrates(n: HTMLElement | null, s: State, api: Api) {
  if (!n) return;
  n.innerHTML = "";
  if (!s.unlocks.patch || !live(s)) {
    crateNode = null;
    return;
  }
  const sh = P.shelf(s, swapFor(s));
  crateNode = crateRow(sh, {
    sel: selCrate(s, sh),
    compact: !tableMode(s),
    pulse: pulseCrates(s),
    last: lastOct(s),
  });
  crateNode.addEventListener("plunk", () => {
    api.sound("thunk", { pitch: 1.4 });
    api.haptic(8);
  });
  n.append(crateNode);
}

/** The crates follow a drag every frame, with no rebuild. */
export function liveCrates(s: State | null) {
  if (!crateNode || !s) return;
  const sh = P.shelf(s, swapFor(s));
  const opts: object = {
    sel: selCrate(s, sh),
    pulse: pulseCrates(s),
    last: lastOct(s),
  };
  fillCrates(crateNode, sh, opts);
}
