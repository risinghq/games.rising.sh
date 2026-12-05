// Weigh-off morning: the line-up, the Weighmaster's entrance, and the scale opening.
import { el } from "../../dom.js";
import {
  L,
  SC,
  UI,
  now,
  next,
  haptic,
  proj,
  setPanel,
  head,
  pop,
  estText,
  type BeatBuilder,
} from "../ctx.js";
import { sfx } from "../sound.js";
import { entryOf } from "../../../sim/weighoff.js";
import type { State } from "../../../sim/types.js";

export const dawn: BeatBuilder = (s: State) => {
  const wo = s.weighoff,
    rows = wo.order.flatMap((id) => {
      const e = entryOf(s, id);
      return e ? [e] : [];
    });
  setPanel(
    head("Mon Oct 26 · Weigh-off day", "The line-up"),
    el("p.wo-note", { text: L.dawn }),
    el(
      "div.wo-lineup",
      {},
      rows.map((e, i) =>
        el(
          "div.wo-line",
          { class: e.you ? "you" : null },
          el("b", { text: i + 1 }),
          el(
            "div.grow",
            {},
            el("div.t", { text: e.you ? `${e.name} (yours)` : `${e.grower}` }),
            el("div.d", { text: e.you ? e.farm : `'${e.name}' · ${e.farm}` }),
          ),
          el("span.est", { text: estText(e) }),
        ),
      ),
    ),
  );
  return { fab: () => ({ label: "Next", icon: "next", onTap: next }) };
};

export const arrive: BeatBuilder = () => {
  // the Weighmaster's entrance (render/cast.js): Marlene rolls in over the empty scale, he plops down, she lifts
  const t0 = now();
  let landed = 0,
    gone = false;
  setPanel(el("p.wo-caption", { text: "Marlene rolls in over the scale..." }));
  return {
    fab: () => null,
    frame() {
      const here = UI.api?.R?.K?.cast?.weighmasterHere ?? now() - t0 > 3500;
      if (here && !landed) {
        landed = now();
        const p = proj(SC.x, 2.6, SC.z);
        pop(L.gasp, p.x, p.y - 40, "big");
        sfx("gasp");
        haptic(30);
        UI.api?.R?.fx?.({ type: "squash", id: "weighmaster", amount: 0.12 });
        setPanel(
          el("p.wo-caption", {
            text: "The crowd gasps. He is twice the size of anybody.",
          }),
        );
      }
      if ((landed && now() - landed > 1700) || now() - t0 > 9000) {
        if (!gone) {
          gone = true;
          next();
        }
      }
    },
  };
};

export const welcome: BeatBuilder = () => {
  setPanel(el("p.wo-caption", { text: "The Q.S.C. Official Scale is open." }));
  return { fab: () => ({ label: "Next", icon: "next", onTap: next }) };
};
