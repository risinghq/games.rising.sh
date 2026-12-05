// A rival on the scale: the placard, quick digits, the lock, maybe a DQ stamp, then a Next pumpkin button; skippable from year 2.
import { el, icon } from "../../dom.js";
import {
  WO,
  L,
  UI,
  now,
  next,
  dispatch,
  haptic,
  readout,
  setPanel,
  head,
  stamp,
  spectator,
  easeOut,
  estText,
  type WoBeat,
} from "../ctx.js";
import { sfx } from "../sound.js";
import { reveal } from "../board.js";
import { entryOf } from "../../../sim/weighoff.js";
import { commas } from "../../../sim/genetics.js";
import type { State } from "../../../sim/types.js";
import type { WeighoffStepOf } from "../../../sim/state.js";

const GAG_BY_NO: Record<
  number,
  { name: string; note: string; headline: string }
> = L.gag;

export function rivalWeigh(
  s: State,
  st: WeighoffStepOf<"weigh">,
): WoBeat | null {
  const e = entryOf(s, st.id);
  if (!e) return null;
  const t0 = now(),
    dur = WO.rivalDigitsMs ?? 2800,
    W = e.W ?? NaN; // digits climb, then the player moves on
  let locked = false,
    gone = false,
    last = -1;
  const digits = el("div.wo-digits", { text: "0" });
  const skip =
    s.clock.year >= WO.rivalSkipFrom
      ? el("button.chip.wo-skip", {
          html: `${icon("skip", "s")}Skip rivals`,
          onclick: () => {
            gone = true;
            reveal(e.id);
            dispatch({ type: "weighoff/skipRivals" });
          },
        })
      : null;
  const panel = el(
    "div.wo-weigh",
    {},
    el(
      "div.wo-placard",
      {},
      el("b", {
        text: e.gag
          ? (GAG_BY_NO[Math.min(s.clock.year, 4)] ?? L.gag[4]).name
          : `'${e.name}'`,
      }),
      el("span", { text: `${e.grower} · ${e.farm}` }),
      el("i", { text: estText(e) }),
    ),
    el("div.wo-readout", {}, digits, el("small", { text: "LB" })),
  );
  setPanel(
    head("The Heaviest", e.gag ? "The Parking Lot Patch" : e.grower),
    panel,
    st.note ? el("p.wo-note", { text: st.note }) : null,
    skip,
  );
  // no auto-advance: the jokes on the placards and in the crowd need time, so the player moves on
  return {
    fab: () =>
      locked && !gone && now() - t0 > dur + 600
        ? {
            label: "Next pumpkin",
            icon: "next",
            onTap: () => {
              gone = true;
              next();
            },
          }
        : null,
    frame() {
      const k = Math.min(1, (now() - t0) / dur),
        v = Math.round(W * easeOut(k));
      if (!locked && v !== last) {
        digits.textContent = commas(v);
        readout(v);
        last = v;
        if (k < 1) sfx("digit");
      }
      if (k >= 1 && !locked) {
        locked = true;
        reveal(e.id);
        UI.api?.sound("thunk");
        haptic(14);
        setTimeout(() => spectator(s, e), 450);
        if (st.dq) {
          panel.after(
            el(
              "div.wo-stamps",
              {},
              stamp(e.gag ? L.stamp.dq : L.stamp.exhibition, "bad"),
            ),
          );
          UI.api?.sound("foghorn");
        }
      }
    },
  };
}
