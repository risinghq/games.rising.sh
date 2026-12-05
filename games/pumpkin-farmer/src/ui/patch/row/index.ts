// The Row sheet: the Planting Table while a row is empty, the row's status once it is in.
import { el } from "../../dom.js";
import { registerSheet, registerPlanning } from "../../registry.js";
import * as P from "../../../sim/patch.js";
import type { State } from "../../../sim/types.js";
import type { Api } from "../../types.js";
import { TP, nameOf } from "../shared.js";
import { afterInset, glidePatch } from "../juice.js";
import { ui, tableMode, defaultRow, resetPick } from "./state.js";
import { renderTop, renderTabs } from "./top.js";
import { renderCrates } from "./crates.js";
import { renderMain, renderHeadMore } from "./controls.js";
import { renderPanel } from "./status.js";
import { renderFoot } from "./foot.js";

registerPlanning("row", (s) => tableMode(s)); // (only asked while the Row sheet is the open one)

/** Everything the sheet shows, as one string: update() rebuilds only when it changes. */
function signature(s: State, table: boolean, gone: boolean) {
  const row = s.patch.rows[ui.row];
  if (!row) return "";
  return [
    ui.row,
    table,
    s.clock.day,
    s.clock.phase,
    s.cash >= 200 ? "rich" : Math.round(s.cash),
    JSON.stringify(row.stock),
    row.stage,
    row.bugs,
    gone,
    row.mildew,
    row.plan?.variety,
    row.plan?.day,
    ui.variety,
    ui.day,
    ui.span?.join(),
    ui.details,
    ui.ask?.line,
    P.barnStock(s),
    P.barnFree(s),
    s.story.goal?.text,
    s.patch.rows
      .map(
        (x) =>
          `${x.open}${x.plantedDay}${x.plan?.day}${x.plan?.variety}${x.bugs > 0}${x.shiny ? 1 : 0}`,
      )
      .join(""),
    Math.round(row.progress),
  ].join("|");
}

/** The Table is a tall sheet (the clock is stopped and the camera only needs the patch); a row's status is the usual one. */
function syncMode(body: HTMLElement, table: boolean, api: Api) {
  if (table === ui.mode) return;
  ui.mode = table;
  const sheet = body.closest("#sheet");
  if (sheet instanceof HTMLElement) {
    sheet.classList.toggle("table", table);
    sheet.style.setProperty("--table-vh", `${TP.table.maxVh}vh`);
  }
  afterInset(() => api.reinset?.());
}

/**
 * When a row's bugs clear, its panel keeps a "Bugs gone!" box in their place for a moment: otherwise everything below
 * jumps up, and the next quick tap lands on "Pull it up and replant". Returns whether the box is showing.
 */
function trackBugsGone(body: HTMLElement, bugs: number) {
  if (bugs > 0) ui.bugged[ui.row] = true;
  else if (ui.bugged[ui.row]) {
    ui.bugged[ui.row] = false;
    ui.bugsGone[ui.row] = performance.now() + 2200;
    const bugBox = body.querySelector(".rowpanel .alertbox.bugs");
    ui.bugBoxH = bugBox instanceof HTMLElement ? bugBox.offsetHeight : 0;
  }
  return performance.now() < (ui.bugsGone[ui.row] || 0);
}

registerSheet("row", {
  eyebrow: (s) =>
    tableMode(s)
      ? "The Planting Table"
      : ui.row === 0
        ? "The patch · front of the store"
        : ui.row < 2
          ? "The patch · up front"
          : "The patch",
  // (on the Table just "Row 2": its plan shows in the tab, the crates and the foot, and the head keeps room for Details)
  title: (s: State) => {
    const row = s.patch.rows[ui.row],
      v = P.displayVariety(row);
    return `Row ${ui.row + 1}${tableMode(s) ? "" : !row?.open ? " · bramble" : v ? ` · ${nameOf(v)}` : row.plan ? ` · ${nameOf(row.plan.variety)} planned` : ""}`;
  },
  build(body, s: State, arg, api: Api) {
    ui.row =
      typeof arg === "number" && Number.isInteger(arg) && s.patch.rows[arg]
        ? arg
        : defaultRow(s);
    ui.open = true;
    ui.sig = "";
    ui.mode = null;
    ui.details = false;
    ui.ask = null;
    resetPick(s);
    body.classList.add("rowsheet");
    body.append(
      el("div.tb-top"),
      el("div.rowtabs", { role: "tablist" }),
      el("div.tb-crates"),
      el("div.tb-main"),
      el("div.rowpanel"),
      el("div.rowfoot"),
    );
    this.update?.(body, s, arg, api);
    afterInset(() => glidePatch(api, s));
  },
  update(body, s: State, _arg, api: Api) {
    if (s.clock.day !== ui.lastDay) {
      ui.lastDay = s.clock.day;
      if (ui.day != null && ui.day < s.clock.day) ui.day = s.clock.day;
    }
    const row = s.patch.rows[ui.row],
      table = tableMode(s);
    if (!row) return;
    syncMode(body, table, api);
    const sig = signature(s, table, trackBugsGone(body, row.bugs));
    if (sig === ui.sig) return;
    ui.sig = sig;
    renderHeadMore(body, s, api);
    renderTop(body.querySelector<HTMLElement>(".tb-top"), s, api);
    renderTabs(body.querySelector<HTMLElement>(".rowtabs"), s, api);
    renderCrates(body.querySelector<HTMLElement>(".tb-crates"), s, api);
    renderMain(body.querySelector<HTMLElement>(".tb-main"), s, api);
    renderPanel(body.querySelector<HTMLElement>(".rowpanel"), s, api);
    renderFoot(body.querySelector<HTMLElement>(".rowfoot"), s, api);
  },
  onClose() {
    ui.open = false;
    ui.drag = null;
    document.querySelector("#sheet")?.classList.remove("table");
  },
});
