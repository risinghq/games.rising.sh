// The tin: three plain taps on her sheet (rulings R0): slide the lid, nick the seed, tuck her in on the heat mat.
import { el, icon } from "../dom.js";
import { CL } from "../../sim/lines-giant.js";
import { fill } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { UI, set, plot, refresh } from "./state.js";
import type { Add } from "./kit.js";

export function tinRitual(s: State, api: Api, add: Add) {
  const p = plot(s),
    step = el(
      "button.btn.primary.block.giant-start",
      { data: { control: "start" } },
      el("span", { html: icon("giant") }),
      el("span", {}, el("b"), el("small")),
    );
  const dots = el("div.giant-dots"),
    seedEl = el("div.giant-seedname");
  step.onclick = () => {
    const i = UI.tin || 0;
    api.R?.fx?.({ type: "giant/tin", step: i + 1 });
    api.sound(i === 2 ? "plink" : "pop");
    api.haptic(10);
    if (i < 2) {
      UI.tin = i + 1;
      return;
    }
    UI.tin = 0;
    api.dispatch({ type: "giant/start" });
    refresh(api);
  };
  add(
    el(
      "div.section.giant-tin",
      {},
      el("div.eyebrow", {
        html: `${icon("sparkle", "s")}${s.clock.year > 1 ? "The seed" : "Grandpa's seed"}`,
      }),
      seedEl,
      step,
      dots,
    ),
    (_s: State) => {
      const i = UI.tin || 0,
        [label, sub] = CL.tin.steps[i] ?? [undefined, undefined];
      set(step.querySelector("b"), label);
      set(step.querySelector("small"), sub);
      set(seedEl, i > 0 ? fill(CL.tin.seed, { seed: p.seed.name }) : "");
      seedEl.hidden = i === 0;
      dots.innerHTML = CL.tin.steps
        .map(
          (_, k) => `<i class="${k < i ? "done" : k === i ? "now" : ""}"></i>`,
        )
        .join("");
    },
  );
}
