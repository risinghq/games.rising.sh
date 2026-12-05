// The [?] chooser over a family that cannot find what it wants: Fetch from barn, or Try ___.
import { $, el, icon } from "../dom.js";
import * as P from "../../sim/patch.js";
import { own } from "../../sim/util.js";
import type { State } from "../../sim/types.js";
import type { Api } from "../types.js";
import type { Family } from "../../sim/state.js";
import { VT, NAMES, dot, unlocked, refusal } from "./ctx.js";

const answering = (s: State, f: Family) =>
  s.season.farmer.tasks.some(
    (t) => t.fam === f.id && (t.k === "fetch" || t.k === "try"),
  );
export const askers = (s: State) =>
  unlocked(s, "wants")
    ? s.season.families.filter(
        (f) =>
          f.state === "want" && f.bubble?.kind === "want" && !answering(s, f),
      )
    : [];

let ask: { node: HTMLElement; api: Api; id: number | null } | null = null;
export function openAsk(api: Api, id: number | null) {
  const s = api.s(),
    f = s?.season.families.find((x) => x.id === id);
  if (!s || !f?.bubble || f.bubble.kind !== "want" || !unlocked(s, "wants"))
    return;
  closeAsk();
  api.dispatch({
    type: "season/answer",
    id: f.id,
    choice: "look",
    quiet: true,
  }); // they wait a moment while you choose
  api.markTouched();
  api.haptic(10);
  api.sound("pop");
  const w0 = f.wants.find((x) => x.st === "open"),
    w = w0?.v ?? f.bubble.v ?? "",
    wkid = w0?.kid ?? false;
  const inBarn = P.barnStock(s, w);
  const tries = Object.keys(VT)
    .filter(
      (v) =>
        v !== w &&
        P.rowsWithPrime(s, v).length &&
        (wkid ? true : !!own(VT, v)?.large),
    )
    .slice(0, 3);
  const choose = (choice: string) => {
    const r = api.dispatch({
      type: "season/answer",
      id: f.id,
      choice,
      quiet: true,
    });
    if (!r.ok) {
      api.toast(refusal(r), "bad");
      api.sound("thunk");
      return;
    }
    api.haptic(14);
    api.sound("plink", { pitch: 1.2 });
    closeAsk();
  };
  const node = el(
    "div.season-ask.card",
    { role: "dialog", "aria-label": "What to do about it" },
    el(
      "div.ahead",
      {},
      dot(w),
      el("span", {
        html: `${wkid ? "A kid wants" : "They want"} <b>${own(NAMES, w) ?? w}</b>`,
      }),
    ),
    // the sure thing is the primary choice when the barn has it; otherwise the first suggestion is
    el(
      inBarn ? "button.btn.primary" : "button.btn",
      { disabled: !inBarn, onclick: () => choose("fetch") },
      el("span", { html: `${icon("barn", "s")} Fetch from barn` }),
      el("span.sub", {
        text: inBarn
          ? `${inBarn} in the barn · sure thing`
          : `None in the barn`,
      }),
    ),
    ...tries.map((v, i) =>
      el(
        !inBarn && i === 0 ? "button.btn.primary" : "button.btn",
        { onclick: () => choose(v) },
        el("span", {}, dot(v), ` Try ${own(NAMES, v) ?? v}`),
        el("span.sub", { text: `${f.type === "regular" ? 85 : 70}% say yes` }),
      ),
    ),
    tries.length
      ? null
      : el("div.muted.small", { text: "Nothing else in the field to offer." }),
  );
  $("#pins")?.append(node);
  ask = { id, node, api };
  placeAsk();
}
export function closeAsk() {
  ask?.node.remove();
  ask = null;
}
export function placeAsk() {
  if (!ask) return;
  const s = ask.api.s(),
    f = s?.season.families.find((x) => x.id === ask?.id);
  if (!s || !f || f.state !== "want" || !f.bubble || answering(s, f)) {
    closeAsk();
    return;
  }
  const p = ask.api.R?.project?.(f.x, 2.2, f.z);
  if (!p) return;
  const w = ask.node.offsetWidth || 220,
    h = ask.node.offsetHeight || 160;
  const top = ($("#hud")?.getBoundingClientRect().bottom || 60) + 8,
    bottom = ($("#tray")?.getBoundingClientRect().top || innerHeight) - 8;
  const x = Math.max(8, Math.min(innerWidth - w - 8, p.x - w / 2)),
    y = Math.max(top, Math.min(bottom - h, p.y - h - 30));
  ask.node.style.transform = `translate(${x}px, ${y}px)`;
}
addEventListener(
  "pointerdown",
  (e) => {
    if (
      ask &&
      e.target instanceof Element &&
      !e.target.closest(".season-ask, .pin")
    )
      closeAsk();
  },
  { capture: true },
);
