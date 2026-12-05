// ---- the text pane: highlight, caret-to-selection, tab and error links -------------------------
import type { EditorUi } from "../types_state.js";
import { EDIT } from "../types_state.js";
import { edRebuildOv } from "../overlay/rebuild.js";
import { edRenderInspector } from "../inspector/index.js";
import {
  edApplyText,
  edCodeMarks,
  edFlushText,
  edGotoLine,
  edHighlight,
} from "../text.js";
import { edKeyHelp } from "../dialogs/key_help.js";

const TEXT_APPLY_DELAY_MS = 450;
const TAB_TEXT = "  ";
const CARET_MOVE_KEYS = /Arrow|Page|Home|End/;

export function edWireTextArea(ui: EditorUi) {
  const ta = ui.ta;
  ta.addEventListener("input", () => {
    edHighlight();
    clearTimeout(EDIT.textT ?? undefined);
    EDIT.textT = setTimeout(edApplyText, TEXT_APPLY_DELAY_MS);
  });
  ta.addEventListener("scroll", () => {
    ui.hl.scrollTop = ta.scrollTop;
    ui.hl.scrollLeft = ta.scrollLeft;
    ui.gut.scrollTop = ta.scrollTop;
  });
  ta.addEventListener("focus", () => {
    EDIT.typing = true;
    EDIT.keys.clear();
  });
  ta.addEventListener("blur", () => {
    EDIT.typing = false;
    edFlushText();
  });
  const onCaretMoved = () => setTimeout(() => edSelectObjectUnderCaret(ta), 0);
  ta.addEventListener("click", onCaretMoved);
  ta.addEventListener("keyup", (e) => {
    if (CARET_MOVE_KEYS.test(e.key)) onCaretMoved();
    else edKeyHelp();
  });
  ta.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    e.preventDefault();
    edInsertTab(ta);
  });
  ui.errs.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const item = target ? target.closest<HTMLElement>("[data-line]") : null;
    if (item) edGotoLine(Number(item.dataset.line));
  });
}

function edInsertTab(ta: HTMLTextAreaElement) {
  document.execCommand?.("insertText", false, TAB_TEXT) ||
    ta.setRangeText(TAB_TEXT, ta.selectionStart, ta.selectionEnd, "end");
}

// The object under the caret is the one selected.
function edSelectObjectUnderCaret(ta: HTMLTextAreaElement) {
  edKeyHelp();
  if (!EDIT.area) return;
  const line = ta.value.slice(0, ta.selectionStart).split("\n").length - 1;
  const index = EDIT.area.objs.findIndex(
    (o) => line >= o.line0 && line <= o.line1,
  );
  if (index === EDIT.sel || ta.value !== EDIT.area.text) return;
  EDIT.sel = index;
  edRenderInspector();
  edCodeMarks();
  edRebuildOv();
}
