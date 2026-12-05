// The panel under a row that is in the ground: its stage, stock, alerts, meters and the replant button.
import { el, icon } from "../../dom.js";
import { T } from "../../../sim/tuning.js";
import { label, dayOf } from "../../../sim/calendar.js";
import { own } from "../../../sim/util.js";
import * as P from "../../../sim/patch.js";
import type { State } from "../../../sim/types.js";
import type { PatchRow } from "../../../sim/state.js";
import type { Api } from "../../types.js";
import { TP, B, OCT1, planted, money, meter } from "../shared.js";
import { bugButtons } from "../squish.js";
import { doAct } from "../acts.js";
import { ui, tableMode, resetPick } from "./state.js";

type RowPanel = (api: Api, s: State, r: number, row: PatchRow) => HTMLElement;

const ROW_PANELS = new Map<string, RowPanel>();
export function registerRowPanel(id: string, fn: RowPanel) {
  ROW_PANELS.set(id, fn);
}

const STAGE_WORD = {
  bramble: "Bramble",
  tilled: "Tilled",
  seeded: "Seeded",
  sprouts: "Sprouts",
  vines: "Vines",
  flowers: "Flowers",
  green: "Green fruit",
  ripe: "Ripe",
  done: "Done",
};

export function renderPanel(n: HTMLElement | null, s: State, api: Api) {
  if (!n) return;
  n.innerHTML = "";
  if (tableMode(s)) return;
  const row = s.patch.rows[ui.row];
  if (!row || !row.open) {
    n.append(brambleNote(s));
    return;
  }
  n.append(...statusPanel(s, api, row));
}

function brambleNote(s: State) {
  const it = own(T.shop, `row${ui.row + 1}`);
  return el("div.empty-note", {
    html: `${icon("lock")}<span>Overgrown with bramble. Clear it in the winter shop: <b>${money(it?.price ?? 0)}</b>${(it?.from ?? 0) > s.clock.year + 1 ? `, from year ${it?.from}` : ""}.</span>`,
  });
}

function stageLines(s: State, row: PatchRow): string[] {
  if (!planted(row)) return [];
  const pr = P.projectRow(s, ui.row),
    d = s.clock.day,
    st = own(STAGE_WORD, row.stage) || row.stage;
  let eta = "";
  if (pr?.mid != null && row.stage !== "ripe" && row.stage !== "done")
    eta = pr.late
      ? ' · <span class="warn">won\'t make it by Oct 25</span>'
      : ` · ripe ~<b>${label(pr.mid)}</b> for <b>${P.spanText(P.rowTargets(s, ui.row)) || "late October"}</b>`;
  const lines = [
    `${icon("patch", "s")}<span><b>${st}</b>${row.stage === "flowers" ? " · bees visiting" : ""}${eta}</span>`,
  ];
  if (row.stage === "ripe" && row.ripeDay != null)
    lines[0] = `${icon("patch", "s")}<span><b>Ripe</b> since ${label(row.ripeDay)}${pr?.cohorts?.some((c) => c.ripe > d) ? " · more to come" : ""}</span>`;
  if (row.set)
    lines.push(
      `${icon("pumpkin", "s")}<span><b>${row.set}</b> fruit set${row.sprayed ? " · no bee bonus (sprayed)" : row.beeFrac > 0 ? ` · bees +${Math.round(TP.bees.perHive * s.patch.hives * row.beeFrac * 100)}%` : ""}</span>`,
    );
  return lines;
}

function stockLine(row: PatchRow): string | null {
  const k = row.stock;
  if (!(k.prime || k.soft || (k.green && row.set))) return null;
  return `${icon("pumpkin", "s")}<span>Prime <b>${k.prime}</b> · green ${k.green} · soft ${k.soft}${k.rotten ? ` · <span class="warn">${k.rotten} rotting</span>` : ""}</span>`;
}

/** Bugs (track E's hunt fills the slot through registerRowPanel; else the squish buttons and Spray) and mildew. */
function alertBoxes(s: State, api: Api, row: PatchRow): HTMLElement[] {
  const alerts: HTMLElement[] = [],
    bugSlot = ROW_PANELS.get("bugs");
  const custom = row.bugs > 0 && bugSlot ? bugSlot(api, s, ui.row, row) : null;
  if (custom) alerts.push(custom);
  else if (row.bugs > 0) {
    alerts.push(
      el(
        "div.alertbox.bugs",
        {},
        el("div", {
          html: `<b>Squash bugs!</b> ${row.bugs >= 0.5 ? "A big cluster." : "Squish them fast for a combo."}`,
        }),
        bugButtons(api, ui.row),
        el(
          "button.btn.small",
          { onclick: () => doAct(api, { type: "patch/spray", row: ui.row }) },
          el("span", { text: `Spray · $${B.spray}` }),
          el("span.sub", {
            text: row.set
              ? "Blocks bugs 14 days"
              : "Voids this row's bee bonus",
          }),
        ),
      ),
    );
  } else if (performance.now() < (ui.bugsGone[ui.row] || 0))
    alerts.push(
      el("div.alertbox.cleared", {
        html: "<b>Bugs gone!</b> Quick paws.",
        style: { minHeight: `${ui.bugBoxH || 0}px` },
      }),
    );
  if (row.mildew > 0) {
    alerts.push(
      el(
        "div.alertbox.mildew",
        {},
        el("div", {
          html: `<b>Powdery mildew.</b> White dust; fruit goes soft sooner.`,
        }),
        el(
          "button.btn.small",
          {
            "data-target": `row:${ui.row}`,
            onclick: () => doAct(api, { type: "patch/milk", row: ui.row }),
          },
          el("span", { text: `Milk spray · $${TP.mildew.spray}` }),
          el("span.sub", { text: "Cures most of it; 10 days" }),
        ),
      ),
    );
  }
  return alerts;
}

function meterRows(s: State, row: PatchRow): HTMLElement[] {
  const out: HTMLElement[] = [],
    fullness = P.fullness(s, ui.row);
  if (planted(row) && row.stage !== "done")
    out.push(
      el(
        "div.meters",
        {},
        el("span.ml", { text: "Health" }),
        meter(row.health, row.health < 0.8 ? "warn" : "good"),
        el("span.ml", { text: "Water" }),
        meter(
          s.patch.moisture,
          s.patch.moisture < TP.moisture.dry ? "bad" : "",
        ),
      ),
    );
  if (s.clock.day >= OCT1 || row.stock.prime)
    out.push(
      el(
        "div.meters",
        {},
        el("span.ml", { text: "Fullness" }),
        meter(
          fullness,
          fullness >= TP.fullness.good
            ? "good"
            : fullness < TP.fullness.bad
              ? "bad"
              : "",
        ),
        el("span.mv", { text: `${Math.round(fullness * 100)}%` }),
      ),
    );
  return out;
}

function statusPanel(s: State, api: Api, row: PatchRow) {
  const lines = stageLines(s, row),
    stock = stockLine(row);
  if (stock) lines.push(stock);
  const out = [
    ...alertBoxes(s, api, row),
    el(
      "div.status",
      {},
      lines.map((h) => el("div.st-line", { html: h })),
    ),
    ...meterRows(s, row),
  ];
  if (planted(row) && s.clock.phase === "grow" && s.clock.day < dayOf("Aug 1"))
    out.push(
      el(
        "button.btn.ghost.small.replant",
        {
          onclick: () => {
            ui.sig = "";
            resetPick(s);
            replantFlow(api, s);
          },
        },
        el("span", { text: "Pull it up and replant…" }),
      ),
    );
  return out;
}

async function replantFlow(api: Api, s: State) {
  if (
    !(await api.confirm(P.PATCH_LINES.gran.replant, {
      yes: "Pull it up",
      no: "Keep it",
      title: "Gran says",
    }))
  )
    return;
  api.dispatch({
    type: "patch/plant",
    row: ui.row,
    variety: ui.variety,
    day: s.clock.day,
    early: true,
    replant: true,
  });
  ui.sig = "";
}
