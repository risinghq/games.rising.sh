// Sparkles, pops and dust for the patch's fx events; also the bounce, squish and flag-pop triggers they set off.
import { ROWS, rowZ, PLACES, VINE_SPOTS } from "../../sim/layout.js";
import { own } from "../../sim/util.js";
import type { FxEvent } from "../types.js";
import { N } from "./constants.js";
import type { PatchContext } from "./context.js";
import type { BiscuitRun } from "./biscuit.js";
import type { Flags } from "./flags.js";

const rowMidX = (ROWS.x0 + ROWS.x1) / 2;
const HIVES_AT = { x: -4.8, y: 1.4, z: -16.2 };

type Ev<T extends FxEvent["type"]> = Extract<FxEvent, { type: T }>;
type Fx = PatchContext["K"]["fx"];
type Handlers = { [T in FxEvent["type"]]?: (ev: Ev<T>, F: Fx) => void };

export function createPatchFx(
  ctx: PatchContext,
  flags: Flags,
  run: BiscuitRun,
  onWatered: () => void,
) {
  const { K, L, rows } = ctx;
  const bounce = (row: number) => {
    const S = rows[row];
    if (S) S.bounce = 1;
    return !!S;
  };

  const on: Handlers = {
    "patch/ripe": (ev, F) =>
      F.sparkle(-1.5, 0.5, rowZ(ev.row), ev.first ? 12 : 5),
    "patch/watered": (_ev, F) => {
      for (let r = 0; r < N; r++) {
        const w = rows[r]?.w;
        if (w?.open && w.planted)
          for (let k = 0; k < 3; k++)
            F.pop(-8 + k * 6 + (r % 2) * 2, 0.3, rowZ(r), 0x9cc6d6, 4);
      }
      onWatered(); // [B] the drooping rows lift in a wave
    },
    // [B] a sowing day: dust along the row, the flag pops, Biscuit runs it
    "patch/sowing": (ev, F) => {
      (ev.rows || []).forEach((r, i) => {
        if (!bounce(r)) return;
        flags.pop(r);
        for (let k = 0; k < 6; k++)
          setTimeout(
            () => F.dust(ROWS.x0 + 0.5 + k * 2.6, rowZ(r)),
            k * 110 + i * 300,
          );
      });
      const r0 = ev.rows?.[0];
      if (r0 !== undefined) run.start(rowZ(r0));
    },
    "patch/squish": (ev, F) => {
      const S = rows[ev.row];
      if (!S) return;
      S.squishT = 1;
      const lay = L[ev.row];
      if (lay) F.pop(lay.cluster, 0.45, rowZ(ev.row), 0x6f8a4a, 6);
    },
    "patch/bugsCleared": (ev, F) => {
      const lay = L[ev.row];
      if (rows[ev.row] && lay) F.sparkle(lay.cluster, 0.4, rowZ(ev.row), 6);
    },
    "patch/sprayed": (ev, F) => {
      if (!rows[ev.row]) return;
      for (let k = 0; k < 4; k++)
        F.pop(
          -8 + k * 4.5,
          0.6,
          rowZ(ev.row),
          ev.kind === "milk" ? 0xf4f1ea : 0xc9d6c0,
          5,
        );
    },
    "patch/cut": (ev, F) => {
      if (!bounce(ev.row)) return;
      F.pop(rowMidX, 0.5, rowZ(ev.row), 0xe0843a, 10);
      F.pop(PLACES.barn.x, 0.8, -10.5, 0xe0843a, 8);
    },
    "patch/restock": (ev, F) => {
      if (bounce(ev.row)) F.sparkle(-2, 0.4, rowZ(ev.row), 8);
    },
    "patch/planted": (ev, F) => {
      if (ev.scheduled || !bounce(ev.row)) return;
      for (let k = 0; k < 5; k++) F.dust(-8 + k * 3.5, rowZ(ev.row));
    },
    "patch/cleared": (ev, F) => {
      for (let k = 0; k < 6; k++)
        F.pop(-8.5 + k * 2.8, 0.5, rowZ(ev.row), 0x55603f, 8);
    },
    "patch/honeyCollected": (_ev, F) =>
      F.sparkle(HIVES_AT.x, HIVES_AT.y, HIVES_AT.z, 10),
    "patch/swarm": (ev, F) => {
      if (ev.state === "caught")
        F.sparkle(HIVES_AT.x, HIVES_AT.y, HIVES_AT.z, 12);
    },
    "patch/shiny": (ev, F) => {
      if (ev.row != null && rows[ev.row])
        F.sparkle(-1.5, 0.8, rowZ(ev.row), 10);
    },
    "patch/volunteer": (ev, F) => {
      const sp = own(VINE_SPOTS, ev.spot);
      if (sp)
        F.pop(
          sp.x,
          sp.y + 0.4,
          sp.z,
          ev.state === "harvested" ? 0xe0843a : 0x7d9a6a,
          8,
        );
    },
  };

  return function fx(ev: FxEvent) {
    if (
      (ev.type === "tap" || ev.type === "squash") &&
      ev.kind === "row" &&
      typeof ev.id === "number"
    )
      bounce(ev.id);
    // F rides along so a delayed dust keeps the fx set that was live at the event.
    (on[ev.type] as ((ev: FxEvent, F: Fx) => void) | undefined)?.(ev, K.fx);
  };
}
