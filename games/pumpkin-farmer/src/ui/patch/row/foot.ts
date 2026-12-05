// The sticky foot of the Row sheet: on the Table the one Plant action, else harvest and the store.
import { el, icon } from "../../dom.js";
import { label } from "../../../sim/calendar.js";
import { own } from "../../../sim/util.js";
import * as P from "../../../sim/patch.js";
import type { State } from "../../../sim/types.js";
import type { Api } from "../../types.js";
import {
  VT,
  TP,
  SEP1,
  OCT1,
  nameOf,
  live,
  weekendNow,
  planted,
  money,
  saleWord,
} from "../shared.js";
import { plinks } from "../juice.js";
import { storeAct } from "../acts.js";
import { ui, tableMode, select } from "./state.js";

export function renderFoot(n: HTMLElement | null, s: State, api: Api) {
  if (!n) return;
  n.innerHTML = "";
  if (!tableMode(s)) {
    const acts = storeActs(s, api);
    n.hidden = !acts.length;
    n.append(...acts);
    return;
  }
  n.hidden = false;
  const row = s.patch.rows[ui.row],
    sp = own(VT, ui.variety),
    r = ui.row + 1,
    now = ui.day === s.clock.day;
  const same =
    row?.plan && row.plan.day === ui.day && row.plan.variety === ui.variety;
  const lesson =
    P.lessonStep(s) === "row1" && ui.row === 0 && ui.span?.[0] === 0;
  if (ui.day == null) {
    n.append(
      el(
        "button.btn.primary.plant",
        { disabled: true },
        el("span", { text: "Pick a weekend" }),
        el("span.sub", {
          text: `Drag row ${r}'s ripe window, or tap a weekend`,
        }),
      ),
    );
  } else if (same) {
    // planned as shown: Done closes the Table (the clock runs again); clearing the plan is the small, separate button
    n.append(
      el(
        "button.btn.small.tb-clear",
        {
          "aria-label": `Clear row ${r}'s plan`,
          onclick: () => {
            api.dispatch({ type: "patch/unplan", row: ui.row });
            ui.day = null;
            ui.span = null;
            ui.sig = "";
            api.sound("tick");
          },
        },
        el("span", { text: "Clear" }),
      ),
      el(
        "button.btn.sage.plant",
        { onclick: () => api.closeSheet() },
        el("span", { text: "Done" }),
        el("span.sub", { text: `Row ${r} goes in on ${label(ui.day ?? 0)}` }),
      ),
    );
  } else {
    n.append(
      el(
        "button.btn.primary.plant",
        {
          class: lesson ? "pulse" : null,
          "data-target": "patch:plant",
          disabled: (sp?.unlock ?? 0) > s.clock.year,
          onclick: () => plant(api, ui.row, ui.variety, ui.day),
        },
        el("span", {
          text: now
            ? `Plant row ${r} now`
            : row?.plan
              ? `Move row ${r} to ${label(ui.day ?? 0)}`
              : `Plant row ${r} on ${label(ui.day ?? 0)}`,
        }),
        el("span.sub", {
          text: now
            ? `${nameOf(ui.variety)} · ${money(sp?.seed ?? 0)} seed`
            : `${nameOf(ui.variety)} · ${money(sp?.seed ?? 0)} that morning`,
        }),
      ),
    );
  }
}

/**
 * Harvest and the store (from Sep 1): cut the row's ripe fruit to the barn, restock it from the barn. The barn habit that
 * pays is on the button (design §13 "Prudence"): cut what would go soft before the next selling day, keep the rest on show.
 */
function storeActs(s: State, api: Api) {
  const row = s.patch.rows[ui.row],
    acts: HTMLElement[] = [];
  if (
    !row?.open ||
    s.clock.day < SEP1 ||
    !(s.unlocks.barn || s.clock.year > 1) ||
    !live(s)
  )
    return acts;
  const k = row.stock,
    free = P.barnFree(s),
    n = Math.min(free, k.prime - (row.shiny ? 1 : 0)),
    bs = P.barnStock(s),
    adv = P.cutAdvice(s, ui.row);
  if (k.prime && !free)
    acts.push(
      el(
        "button.btn.plant",
        { disabled: true },
        el("span", { html: `${icon("barn", "s")} Barn full` }),
        el("span.sub", { text: `${P.barnCap(s)} is all it holds` }),
      ),
    );
  else if (k.prime && adv && !weekendNow(s)) {
    acts.push(
      el(
        "button.btn.primary.plant",
        {
          "data-target": `row:${ui.row}`,
          onclick: () => storeAct(api, ui.row, "cut", adv.n),
        },
        el("span", { html: `${icon("barn", "s")} Cut ${adv.n} going soft` }),
        el("span.sub", { text: `Or they rot before ${saleWord(adv.sale)}` }),
      ),
    );
    if (adv.n < n)
      acts.push(
        el(
          "button.btn.plant",
          { onclick: () => storeAct(api, ui.row, "cut") },
          el("span", { text: `Cut all ${n}` }),
          el("span.sub", { text: `Barn has room for ${free}` }),
        ),
      );
  } else if (k.prime) {
    // nothing here goes soft before it sells: cutting is allowed, but the field is the store
    const keep = weekendNow(s)
      ? `Barn has room for ${free}`
      : `They'll keep on show till ${saleWord(P.nextSale(s.clock.day))}`;
    acts.push(
      el(
        weekendNow(s) ? "button.btn.primary.plant" : "button.btn.plant",
        {
          "data-target": `row:${ui.row}`,
          disabled: n <= 0,
          onclick: () => storeAct(api, ui.row, "cut"),
        },
        el("span", {
          html: `${icon("barn", "s")} Cut ${Math.max(0, n)} → barn`,
        }),
        el("span.sub", { text: keep }),
      ),
    );
  }
  if (bs && s.clock.day >= OCT1)
    acts.push(
      el(
        "button.btn.plant",
        {
          disabled: P.fullness(s, ui.row) >= 1,
          onclick: () => storeAct(api, ui.row, "restock"),
        },
        el("span", {
          html: `${icon("pumpkin", "s")} Restock ${Math.min(bs, TP.barn.restockN)}`,
        }),
        el("span.sub", { text: `${bs} in the barn` }),
      ),
    );
  return acts;
}

async function plant(api: Api, r: number, v: string, day: number | null) {
  const had = api.s()?.patch.rows[r]?.plan;
  if (had) api.dispatch({ type: "patch/unplan", row: r, quiet: true });
  let res = api.dispatch({
    type: "patch/plant",
    row: r,
    variety: v,
    day,
    quiet: true,
  });
  if (res.reason === "early")
    res = api.dispatch({
      type: "patch/plant",
      row: r,
      variety: v,
      day,
      early: true,
      quiet: true,
    });
  if (res.reason === "replant") {
    if (
      !(await api.confirm(typeof res.confirm === "string" ? res.confirm : "", {
        yes: "Replant",
        no: "Keep it",
        title: "Gran says",
      }))
    )
      return;
    res = api.dispatch({
      type: "patch/plant",
      row: r,
      variety: v,
      day,
      early: true,
      replant: true,
      quiet: true,
    });
  }
  if (!res.ok) {
    if (had)
      api.dispatch({
        type: "patch/plant",
        row: r,
        variety: had.variety,
        day: had.day,
        early: true,
        quiet: true,
      });
    const why = res.reason ?? "failed";
    api.toast(why.slice(0, 1).toUpperCase() + why.slice(1), "bad");
    api.sound("thunk");
    return;
  }
  api.haptic(12);
  plinks(api, 3, 1);
  // move on to the next empty row, so planning a whole field is drag, Plant, drag, Plant
  const s = api.s();
  if (!s) return;
  const next = s.patch.rows.findIndex(
    (row, i) => i !== r && row.open && !planted(row) && !row.plan,
  );
  if (next >= 0 && s.clock.phase === "grow")
    setTimeout(() => {
      const cur = api.s();
      if (cur) select(cur, next, api);
    }, 450);
  ui.sig = "";
}
