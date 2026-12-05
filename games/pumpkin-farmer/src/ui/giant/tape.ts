// The tape, at the top of the Care tab from the Vine Crawl on: Measure (it rests a few days between tapes), Knock (the word
// is the pitch: a deep THOONK is a dense one), and the pace line read from the last tape.
import { el, icon } from "../dom.js";
import {
  alive,
  estText,
  consequence,
  pace,
  nextTapeDay,
} from "../../sim/giant.js";
import { CL } from "../../sim/lines-giant.js";
import { fill } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import { GT, UI, set, plot } from "./state.js";
import { btnEl } from "./kit.js";
import type { Add } from "./kit.js";
import { dayWord } from "./words.js";

export function tapeBar(api: Api, add: Add) {
  const measure = btnEl(
    "button.btn.primary.giant-measure",
    {
      data: { control: "measure" },
      onclick: () => {
        const st = api.s();
        if (st) api.dispatch({ type: "giant/measure", plot: plot(st).plot });
      },
    },
    el("span", { html: icon("scale") }),
    el("span", {}, el("b", { text: CL.measure.button }), el("small")),
  );
  const knock = btnEl(
    "button.btn.giant-knock",
    {
      onclick: () => {
        const st = api.s();
        if (st) api.dispatch({ type: "giant/knock", plot: plot(st).plot });
      },
    },
    el("span", { html: icon("giant") }),
    el(
      "span",
      {},
      el("b", { text: CL.measure.knock }),
      el("small", { text: UI.knock || "listen" }),
    ),
  );
  const paceEl = el("div.giant-pace");
  add(
    el(
      "div.giant-tapebar",
      {},
      el("div.giant-line", {}, measure, knock),
      paceEl,
    ),
    (s: State) => {
      const p = plot(s),
        next = nextTapeDay(p),
        rest = next > s.clock.day;
      measure.disabled = rest || !alive(p);
      knock.disabled = !alive(p);
      set(
        measure.querySelector("small"),
        !alive(p)
          ? "nothing to tape"
          : rest
            ? fill(CL.measure.next, { day: dayWord(s, next) })
            : p.est
              ? estText(p.est)
              : "her first tape",
      );
      set(knock.querySelector("small"), UI.knock || "listen");
      const pc = pace(s, p);
      set(
        paceEl,
        pc
          ? [
              consequence(s, "tape", p),
              pc.kelp >= GT.pace.kelpMin
                ? fill(CL.pace.kelp, { k: pc.kelp })
                : "",
            ]
              .join(" ")
              .trim()
          : CL.pace.none,
      );
    },
  );
}
