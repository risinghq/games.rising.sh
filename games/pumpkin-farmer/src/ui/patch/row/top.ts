// The head of the Row sheet: the "clock stopped" slate with Gran's chalk, and the row tabs.
import { el, icon } from "../../dom.js";
import { clockStrip } from "../../banner.js";
import { portraitEl } from "../../dialog.js";
import * as P from "../../../sim/patch.js";
import type { State } from "../../../sim/types.js";
import type { Api } from "../../types.js";
import { planted, dot } from "../shared.js";
import { ui, tableMode, select } from "./state.js";

/** Gran's chalk: her lesson, Ask Gran, or last October in years 2+. */
function coachLine(s: State) {
  if (ui.ask) return ui.ask.line;
  const step = P.lessonStep(s),
    T_ = P.PATCH_LINES.table;
  if (step === "row1")
    return ui.row === 0 && ui.span?.[0] === 0 ? T_.row1b : T_.row1;
  if (step === "row2") return T_.row2;
  if (step === "handover") return T_.handover;
  if (
    s.clock.year > 1 &&
    s.patch.rows.some((row) => row.open && !planted(row) && !row.plan)
  )
    return P.lastOctLine(s);
  return null;
}

export function renderTop(n: HTMLElement | null, s: State, api: Api) {
  if (!n) return;
  n.innerHTML = "";
  if (!tableMode(s)) return;
  n.append(clockStrip(P.PATCH_LINES.table.clock));
  const line = coachLine(s);
  if (line)
    n.append(
      el(
        "div.tb-coach",
        {},
        portraitEl(api, "gran", s, "small"),
        el("span", { text: line }),
      ),
    );
}

/** Each tab says the weekends its row is ripe for (its own projection: the same alone as in a full plan). */
export function renderTabs(n: HTMLElement | null, s: State, api: Api) {
  if (!n) return;
  n.innerHTML = "";
  s.patch.rows.forEach((row, r) => {
    const v = P.displayVariety(row) || row.plan?.variety,
      ts =
        row.open && (planted(row) || row.plan)
          ? P.spanText(P.rowTargets(s, r))
          : "";
    const b = el(
      "button.rowtab",
      {
        class:
          [
            r === ui.row ? "on" : "",
            !row.open ? "locked" : "",
            row.bugs > 0 ? "bugs" : "",
          ].join(" ") || null,
        role: "tab",
        "aria-selected": r === ui.row ? "true" : "false",
        "aria-label": `Row ${r + 1}${row.open ? (ts ? `, ripe for ${ts}` : "") : " (bramble)"}`,
        onclick: () => select(s, r, api),
      },
      el(
        "span.rt-n",
        {},
        row.open
          ? v
            ? dot(v, row.plan && !planted(row) ? "ring" : "")
            : el("span.vdot.soil")
          : el("span", { html: icon("lock", "s") }),
        el("b", { text: r + 1 }),
      ),
      row.open ? el("small.rt-w", { text: ts || "·" }) : null,
    );
    n.append(b);
  });
}
