// ---- the hint line, the hover tooltip and the whole-panel refresh ------------------------------
import { escH } from "../../core/shared.js";
import type { EditorHandle } from "../../areas/types.js";
import { AK } from "../../areas/catalogue/kinds.js";
import type { EditorOpts, EditorTool } from "../types-state.js";
import { EDIT } from "../types-state.js";
import { edRebuildOv } from "../overlay/rebuild.js";
import { selectArea, syncBar } from "./top-bar.js";
import { edFab, edIsCoarsePointer } from "./touch.js";
import { edRenderInspector } from "../inspector/index.js";
import { edCodeMarks, edSetTextarea } from "../text.js";

const TOOLTIP_RIGHT_MARGIN_PX = 220;
const TOOLTIP_OFFSET_X_PX = 16;
const TOOLTIP_OFFSET_Y_PX = 14;

export function refreshPanels(o: EditorOpts = {}) {
  const ui = EDIT.ui;
  if (!ui) return;
  const active = document.activeElement;
  const typingInInspector =
    active && active.tagName === "INPUT" && ui.insp.contains(active);
  selectArea();
  syncBar();
  if (!typingInInspector) edRenderInspector();
  if (!o.keepText) edSetTextarea();
  edCodeMarks();
  edRebuildOv();
  renderHint();
}

const pointCount = (n: number) => `${n} point${n > 1 ? "s" : ""}`;
const kindName = (tool: EditorTool) =>
  AK[tool.kind]?.label.toLowerCase() ?? tool.kind;
const variantPrefix = (tool: EditorTool) =>
  tool.variant ? tool.variant + " " : "";

// No keys on a phone: say what the fingers do.
function edTouchHint(): string {
  const tool = EDIT.tool;
  if (tool && tool.multi) {
    return tool.pts.length
      ? `${pointCount(tool.pts.length)} · tap for more, then Finish`
      : `Tap along the ground to lay out the ${kindName(tool)}`;
  }
  if (tool)
    return `Tap the ground to place ${variantPrefix(tool)}${kindName(tool)}`;
  if (!EDIT.area) return "Tap ＋ to pick something, then tap the ground";
  return EDIT.sel >= 0
    ? "Drag it to move it"
    : "Tap a thing to select it · drag to look around · pinch to zoom";
}

function edKeyboardHint(): string {
  const tool = EDIT.tool;
  if (tool && tool.multi) {
    return tool.pts.length
      ? `${pointCount(tool.pts.length)} · click for more · <kbd>Enter</kbd> finishes · <kbd>Backspace</kbd> takes one back`
      : `Click along the ground to lay out the ${kindName(tool)}, point by point`;
  }
  if (tool) {
    const turned = tool.rot ? ` (${tool.rot}°)` : "";
    return `Click to place ${variantPrefix(tool)}${kindName(tool)} · <kbd>R</kbd> turns it${turned} · <kbd>Esc</kbd> stops`;
  }
  if (!EDIT.area) {
    return "Pick something on the left and click the ground — a new area starts where you place it";
  }
  return EDIT.sel >= 0
    ? "Drag to move · <kbd>R</kbd> turn · <kbd>Del</kbd> remove · <kbd>Ctrl</kbd>+<kbd>D</kbd> copy · <kbd>Esc</kbd> deselect"
    : "Click a thing to select it · drag the ground to look around · right-drag to turn";
}

export function renderHint() {
  const ui = EDIT.ui;
  if (!ui) return;
  edFab();
  ui.hint.innerHTML = edIsCoarsePointer() ? edTouchHint() : edKeyboardHint();
}

export function edHoverTip(handle: EditorHandle | null) {
  const ui = EDIT.ui;
  if (!ui) return;
  const tip = ui.tip;
  if (!handle) {
    tip.hidden = true;
    return;
  }
  const kind = AK[handle.obj.kind];
  if (!kind) return;
  const name = escH(handle.obj.name || kind.label);
  const detail = escH(
    kind.variants ? handle.obj.variant : kind.label.toLowerCase(),
  );
  const elsewhere =
    handle.area !== EDIT.area ? " · " + escH(handle.area.hdr!.name) : "";
  const error = handle.err ? `<em>${escH(handle.err)}</em>` : "";
  tip.innerHTML = `<b>${name}</b><span>${detail}${elsewhere}</span>${error}`;
  tip.hidden = false;
  tip.style.left =
    Math.min(
      innerWidth - TOOLTIP_RIGHT_MARGIN_PX,
      EDIT.mx + TOOLTIP_OFFSET_X_PX,
    ) + "px";
  tip.style.top = EDIT.my + TOOLTIP_OFFSET_Y_PX + "px";
}
