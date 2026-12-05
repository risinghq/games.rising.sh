// The leaderboard ribbon across the top: every pumpkin weighed so far, heaviest first, disqualified ones at the end.
import { el } from "../dom.js";
import { commas } from "../../sim/genetics.js";
import type { State } from "../../sim/types.js";

let node: HTMLElement = document.createElement("div");
let shown = new Set<string>(),
  lastShown = "",
  sig = "",
  year = 0;

/** A fresh ribbon element, hidden until something is on it. */
export function mountBoard() {
  node = el("div.wo-board");
  sig = "";
  node.hidden = true;
  return node;
}

export const boardHidden = () => node.hidden;
export const reveal = (id: string) => {
  shown.add(id);
  lastShown = id;
};

/** A new year starts on an empty ribbon. */
export function resetBoardForYear(y: number) {
  if (year === y) return;
  year = y;
  shown = new Set();
  sig = "";
}
/** A load mid-weigh-off: everything weighed before the current step is already on the board. */
export function seedBoard(s: State) {
  const wo = s.weighoff;
  wo.steps.forEach((x, i) => {
    if (x.k === "weigh" && i < wo.i) shown.add(x.id);
  });
}

export function syncBoard(s: State) {
  const wo = s.weighoff,
    show =
      wo.stage === "pretty" ||
      wo.stage === "heavy" ||
      wo.stage === "results" ||
      wo.stage === "done";
  const key = `${show}|${[...shown].join(",")}`;
  if (key === sig) return;
  sig = key;
  const b = node;
  b.hidden = !show || !shown.size;
  if (b.hidden) return;
  const es = wo.entries.filter((e) => shown.has(e.id));
  const valid = es
    .filter((e) => !e.gag && !e.dq && !e.exhibition)
    .sort((a, c) => (c.W ?? 0) - (a.W ?? 0));
  const out = es.filter((e) => !valid.includes(e));
  const who = (e: (typeof es)[number]) =>
    e.you ? e.name : e.grower.split(" ").pop();
  b.innerHTML = "";
  b.append(el("span.wo-board-t", { text: "Heaviest" }));
  valid.forEach((e, i) =>
    b.append(
      el(
        "span.wo-slot",
        { class: `${e.you ? "you" : ""} ${e.id === lastShown ? "new" : ""}` },
        el("b", { text: i + 1 }),
        el("span", { text: who(e) }),
        el("i", { text: commas(e.W ?? NaN) }),
      ),
    ),
  );
  out.forEach((e) =>
    b.append(
      el(
        "span.wo-slot.out",
        {},
        el("span", { text: e.gag ? "Raccoons" : who(e) }),
        el("i", { text: "DQ" }),
      ),
    ),
  );
  b.querySelector(".new")?.scrollIntoView({
    inline: "center",
    block: "nearest",
  });
}
