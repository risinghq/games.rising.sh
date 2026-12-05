// The middle of the Table: the variety toggle, the strip, the weekend chips, and the details when asked for.
import { el } from "../../dom.js";
import { label, weekends } from "../../../sim/calendar.js";
import { own } from "../../../sim/util.js";
import * as P from "../../../sim/patch.js";
import type { State } from "../../../sim/types.js";
import type { Api } from "../../types.js";
import { VT, TP, nameOf, dot } from "../shared.js";
import { plinks } from "../juice.js";
import { ui, tableMode, spanOf } from "./state.js";
import { strip } from "./strip.js";
import { bar } from "./lanes.js";

export function renderMain(n: HTMLElement | null, s: State, api: Api) {
  if (!n) return;
  n.innerHTML = "";
  if (!tableMode(s)) return;
  n.append(varieties(s, api), strip(s, api), chips(s, api));
  const det = el("div.tb-details", { hidden: !ui.details });
  n.append(det);
  if (ui.details) details(det, s, api);
}

/**
 * "Details" (the ripeness lanes, nudges, Ask Gran) sits in the sheet's head, next to the close button: on a phone the
 * sticky Plant foot would cover it at the bottom of the Table. Opening it scrolls the details into view.
 */
export function renderHeadMore(body: HTMLElement, s: State, api: Api) {
  const head = body.closest("#sheet")?.querySelector(".sheet-head");
  if (!head) return;
  let b = head.querySelector(".tb-headmore");
  if (!tableMode(s)) {
    b?.remove();
    return;
  }
  if (!b) {
    b = el("button.btn.ghost.small.tb-headmore", {
      onclick: () => {
        ui.details = !ui.details;
        ui.sig = "";
        api.sound("tick");
        if (ui.details)
          requestAnimationFrame(() =>
            body.querySelector(".tb-details")?.scrollIntoView({
              block: "start",
              behavior: api.settings?.reduceMotion ? "auto" : "smooth",
            }),
          );
      },
    });
    head.insertBefore(b, head.lastElementChild);
  }
  b.textContent = ui.details ? "Hide details" : "Details";
  b.setAttribute("aria-expanded", ui.details ? "true" : "false");
}

/**
 * Weekend chips: tap one to target it, an adjacent one to grow the span to two, another to start again there, an end of a
 * span to shrink it. A weekend this variety can't reach any more is greyed with why.
 */
function chips(s: State, api: Api) {
  const box = el("div.tb-chips", { role: "group", "aria-label": "Ripe for" });
  weekends().forEach((w, i) => {
    const why = P.reachOf(s, ui.variety, i),
      on = ui.span && i >= ui.span[0] && i <= ui.span[1];
    const pulse =
      (P.lessonStep(s) === "row1" && ui.row === 0 && i === 0 && !on) ||
      (ui.ask?.span?.[0] === i && !on);
    box.append(
      el(
        "button.tb-chip",
        {
          class: [on ? "on" : "", pulse ? "pulse" : ""].join(" ") || null,
          disabled: !!why,
          "aria-pressed": on ? "true" : "false",
          data: { target: `wk:${i}` },
          onclick: () => tapWeekend(s, api, i),
        },
        el("b", { text: `W${i + 1}` }),
        el("small", { text: why || label(w.sat) }),
      ),
    );
  });
  return box;
}

function tapWeekend(s: State, api: Api, i: number) {
  const sp = ui.span;
  if (sp && sp[0] === sp[1] && Math.abs(i - sp[0]) === 1)
    ui.span = [Math.min(i, sp[0]), Math.max(i, sp[0])];
  else if (sp && sp[0] !== sp[1] && (i === sp[0] || i === sp[1]))
    ui.span = i === sp[0] ? [sp[1], sp[1]] : [sp[0], sp[0]];
  else ui.span = [i, i];
  ui.day = P.targetDay(s, ui.variety, ui.span);
  ui.ask = null;
  ui.sig = "";
  api.haptic(8);
  api.sound("tick");
}

/** What a row gives, in the words of the crates. */
const varietySub = (v: string) => {
  const t = own(VT, v);
  return t
    ? `${t.fruit} ${t.large ? "big" : "small"}, keeps ${t.prime} days`
    : "";
};

function varieties(s: State, api: Api) {
  const box = el("div.tb-vars", {
    role: "radiogroup",
    "aria-label": "Variety",
  });
  for (const v of P.unlockedVarieties(s)) {
    box.append(
      el(
        "button.tb-var",
        {
          class: ui.variety === v ? "on" : null,
          role: "radio",
          "aria-checked": ui.variety === v ? "true" : "false",
          onclick: () => {
            ui.variety = v;
            if (ui.span) ui.day = P.targetDay(s, v, ui.span);
            ui.sig = "";
            api.haptic(6);
            api.sound("tick");
          },
        },
        el(
          "span.tv-n",
          {},
          dot(v),
          el("b", { text: nameOf(v) }),
          el("i", { text: `$${own(VT, v)?.seed ?? ""}` }),
        ),
        el("small", { text: varietySub(v) }),
      ),
    );
  }
  return box;
}

/** Details: the ripeness lanes (every row), the nudges, Ask Gran, and in years 2+ Gran's usual. */
function details(n: HTMLElement, s: State, api: Api) {
  const lanes = el("div.fbar-wrap");
  n.append(lanes);
  requestAnimationFrame(() => bar(lanes, s));
  const [lo, hi] = P.tableWindow(s),
    step = TP.table.nudgeDays;
  const nudge = (k: number) =>
    el(
      "button.btn.small",
      {
        disabled: ui.day == null || (k < 0 ? ui.day <= lo : ui.day >= hi),
        onclick: () => {
          ui.day = Math.min(hi, Math.max(lo, (ui.day ?? lo) + k * step));
          ui.span = spanOf(P.ghostTargets(s, ui.variety, ui.day));
          ui.sig = "";
          api.sound("tick");
        },
      },
      el("span", { text: k < 0 ? `◂ ${step} days` : `${step} days ▸` }),
    );
  const acts = el(
    "div.acts.tb-acts",
    {},
    nudge(-1),
    nudge(1),
    el(
      "button.btn.small.tb-ask",
      {
        onclick: () => {
          const cur = api.s();
          if (!cur) return;
          ui.ask = P.askGran(cur);
          if (ui.ask.variety) ui.variety = ui.ask.variety;
          ui.sig = "";
          api.sound("pop");
        },
      },
      el("span", { text: "Ask Gran" }),
    ),
  );
  if (s.clock.year > 1 && P.gransPlan(s).length)
    acts.append(
      el(
        "button.btn.small",
        {
          "data-target": "patch:gran",
          onclick: () => {
            if (api.dispatch({ type: "patch/gran" }).ok) {
              plinks(api, 4, 0.9);
              api.haptic(14);
              ui.sig = "";
            }
          },
        },
        el("span", { text: "Gran's usual" }),
      ),
    );
  n.append(acts);
}
