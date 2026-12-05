// ---- the text panel -----------------------------------------------------------------------------------------------------------
import { escH, valuesOf } from "../core/shared.js";
import { $ } from "../ui/shared.js";
import { EditorError, EditorKind, EditorToken } from "../areas/types.js";
import { AK, AKA } from "../areas/catalogue/kinds.js";
import { AC_NAMES } from "../areas/catalogue/colors.js";
import { atokenize } from "../areas/text/read/tokenize.js";
import { AREAS } from "../areas/runtime/area-registry/registry.js";
import { EDIT } from "./types_state.js";
import { edRebuildOv } from "./overlay/rebuild.js";
import { edPushHist } from "./history.js";
import { edAreaSelect, edBarState } from "./view_slot.js";
import { renderInspectorSlot } from "./inspector/render_slot.js";
import { edKeyHelp } from "./dialogs/key_help.js";

export function edSetTextarea() {
  const ui = EDIT.ui;
  if (!ui) return;
  const ta = ui.ta,
    a = EDIT.area,
    v = a ? a.text : "";
  if (ta.value !== v) {
    const st = ta.scrollTop,
      sl = ta.scrollLeft,
      ss = ta.selectionStart,
      se = ta.selectionEnd;
    ta.value = v;
    ta.scrollTop = st;
    ta.scrollLeft = sl;
    if (document.activeElement === ta)
      ta.setSelectionRange(Math.min(ss, v.length), Math.min(se, v.length));
  }
  ta.disabled = !a;
  edHighlight();
  const so = a && a.objs[EDIT.sel];
  edKeyHelp(so ? so.kind : undefined);
}
export function edApplyText() {
  clearTimeout(EDIT.textT ?? undefined);
  EDIT.textT = null;
  const ui = EDIT.ui;
  if (!ui) return;
  const a = EDIT.area,
    ta = ui.ta;
  if (!a || ta.value === a.text) return;
  AREAS.setText(a, ta.value);
  edPushHist(a);
  edBarState();
  if (EDIT.sel >= a.objs.length) EDIT.sel = -1;
  edAreaSelect();
  renderInspectorSlot();
  edHighlight();
  edRebuildOv();
}
export function edFlushText() {
  if (EDIT.textT) edApplyText();
}
const ED_KEYW = new Set();
export function edHighlight() {
  const ui = EDIT.ui;
  if (!ui) return;
  const a = EDIT.area,
    text = ui.ta.value,
    lines = text.split("\n");
  const errs = a && text === a.text ? a.errs : [];
  const byLine = new Map<number, EditorError[]>();
  for (const e of errs) {
    const L = byLine.get(e.line) || [];
    L.push(e);
    byLine.set(e.line, L);
  }
  let html = "",
    gut = "";
  let kindHere: EditorKind | null = null;
  lines.forEach((ln, li) => {
    const { toks, comment } = atokenize(ln);
    const marks = byLine.get(li) || [];
    const first = toks[0],
      indented = /^[ \t]/.test(ln);
    if (first && first.t === "word" && !indented)
      kindHere = AK[first.v] || AK[AKA[first.v]] || null;
    const K = kindHere;
    let out = "",
      pos = 0;
    const cls = (t: EditorToken, i: number) => {
      if (t.t === "num") return "n";
      if (t.t === "str") return "s";
      if (t.t === "col") return "c";
      if (i === 0 && !indented)
        return t.v === "area" ? "a" : AK[t.v] || AK[AKA[t.v]] ? "k" : "x";
      if (K && ((K.variants || []).includes(t.v) || K.bare[t.v])) return "v";
      if (K && (K.keys[t.v] || K.keys[K.alias[t.v]])) return "p";
      if (!K && ["at", "radius", "title"].includes(t.v)) return "p";
      if (K)
        for (const sp of valuesOf(K.props))
          if (sp.t === "enum" && sp.opts!.includes(t.v)) return "v";
      if (AC_NAMES[t.v]) return "v";
      return "w";
    };
    toks.forEach((t, i) => {
      out += escH(ln.slice(pos, t.c0));
      const bad = marks.some(
        (m) => !m.warn && m.c0 <= t.c0 && m.c1 >= t.c1 && m.c1 > m.c0,
      );
      const warn = marks.some(
        (m) => m.warn && m.c0 <= t.c0 && m.c1 >= t.c1 && m.c1 > m.c0,
      );
      const st = t.t === "col" ? ` style="--sw:${t.v}"` : "";
      out += `<span class="${cls(t, i)}${bad ? " e" : warn ? " wn" : ""}"${st}>${escH(ln.slice(t.c0, t.c1))}</span>`;
      pos = t.c1;
    });
    if (comment) {
      out +=
        escH(ln.slice(pos, comment.c0)) +
        `<span class="m">${escH(comment.text)}</span>`;
    } else out += escH(ln.slice(pos));
    html += `<div class="l" data-l="${li}">${out || " "}</div>`;
    gut += `<div class="${marks.some((m) => !m.warn) ? "bad" : marks.length ? "warn" : ""}">${li + 1}</div>`;
  });
  ui.hl.innerHTML = `<div class="hl-in">${html}</div>`;
  ui.gut.innerHTML = gut;
  const ls = ui.hl.querySelectorAll<HTMLElement>(".l"),
    gs = ui.gut.children;
  for (let i = 0; i < ls.length; i++) {
    const hh = ls[i].offsetHeight;
    if (hh > 19 && gs[i]) (gs[i] as HTMLElement).style.height = hh + "px";
  }
  ui.gut.style.paddingBottom =
    (ui.ta.scrollHeight > ui.ta.clientHeight ? 40 : 8) + "px";
  ui.hl.scrollTop = ui.ta.scrollTop;
  ui.hl.scrollLeft = ui.ta.scrollLeft;
  ui.gut.scrollTop = ui.ta.scrollTop;
  edCodeMarks(true);
  // the problems, listed under the text
  const E = ui.errs;
  if (!errs.length) {
    E.innerHTML =
      a && text === a.text
        ? '<div class="ok">No problems.</div>'
        : '<div class="wait">…</div>';
    $("edErrN").textContent = "";
  } else {
    E.innerHTML = errs
      .slice(0, 30)
      .map(
        (e) =>
          `<button class="err${e.warn ? " warn" : ""}" data-line="${e.line}"><span>${e.line + 1}</span>${escH(e.msg)}</button>`,
      )
      .join("");
    const nb = errs.filter((e) => !e.warn).length;
    $("edErrN").textContent = nb
      ? nb + (nb === 1 ? " problem" : " problems")
      : errs.length + " note" + (errs.length > 1 ? "s" : "");
  }
}
export function edCodeMarks(noHl?: boolean) {
  // shade the selected object's lines
  const ui = EDIT.ui,
    a = EDIT.area;
  if (!ui) return;
  for (const d of ui.hl.querySelectorAll(".l.sel")) d.classList.remove("sel");
  const o = a && a.objs[EDIT.sel];
  if (o && ui.ta.value === a.text)
    for (let li = o.line0; li <= o.line1; li++)
      ui.hl.querySelector(`.l[data-l="${li}"]`)?.classList.add("sel");
}
export const edLineTop = (li: number) => {
  const ui = EDIT.ui;
  if (!ui) return li * 19;
  const el = ui.hl.querySelector<HTMLElement>(`.l[data-l="${li}"]`);
  return el ? el.offsetTop : li * 19;
};
export function edRevealLine() {
  const ui = EDIT.ui;
  if (!ui) return;
  const a = EDIT.area,
    o = a && a.objs[EDIT.sel],
    ta = ui.ta;
  if (!o) return;
  const top = edLineTop(o.line0),
    bot = edLineTop(o.line1 + 1) || top + 19;
  if (top < ta.scrollTop + 8 || bot > ta.scrollTop + ta.clientHeight - 8)
    ta.scrollTop = Math.max(0, top - ta.clientHeight * 0.35);
  ui.hl.scrollTop = ta.scrollTop;
  ui.gut.scrollTop = ta.scrollTop;
}
export function edGotoLine(li: number) {
  const ui = EDIT.ui;
  if (!ui) return;
  const ta = ui.ta,
    L = ta.value.split("\n");
  let p = 0;
  for (let i = 0; i < li && i < L.length; i++) p += L[i].length + 1;
  ta.focus();
  ta.setSelectionRange(p, p + (L[li] || "").length);
  ta.scrollTop = Math.max(0, edLineTop(li) - ta.clientHeight * 0.35);
}
