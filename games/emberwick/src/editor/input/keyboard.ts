// ---- editor input: keyboard ---------------------------------------------------------------------------------------------------
import { renderer } from "../../registry/scene.js";
import { CAM } from "../../registry/cam.js";
import { $ } from "../../core/dom.js";
import { UI } from "../../registry/ui.js";
import { EDIT } from "../types-state.js";
import { editClose, editOpen } from "../session.js";
import { edFly } from "../camera-pick.js";
import { edRebuildOv } from "../overlay/rebuild.js";
import {
  edDeleteSel,
  edDuplicate,
  edFinishLine,
  edRotateSel,
  edSelect,
  edSetTool,
} from "../objects/index.js";
import { edSelHandle } from "../selection.js";
import { edUndo } from "../undo.js";
import {
  EDITOR_FIELD_TAGS,
  EDITOR_KEY_ZOOM_IN,
  EDITOR_KEY_ZOOM_OUT,
  EDITOR_SCROLL_KEYS,
  FOCUS_MIN_DIST,
  FOCUS_RADIUS_FACTOR,
  RESIZE_DEBOUNCE_MS,
  ROTATE_STEP_DEG,
  setEditorZoom,
} from "./constants.js";
import { bindPointer } from "./pointer.js";
import { edToggleView } from "../panels/top-bar.js";
import { edHint } from "../view-slot.js";
import { edHighlight } from "../text.js";
import { edCloseModal } from "../dialogs/modal.js";

export function edBind() {
  if (EDIT.bound) return;
  EDIT.bound = true;
  bindKeyboard();
  bindPointer(renderer.domElement);
}

function bindKeyboard() {
  addEventListener("keydown", onEditorKeyDown);
  addEventListener("keyup", (e) => EDIT.keys.delete(e.code));
  addEventListener("blur", () => EDIT.keys.clear());
  addEventListener("resize", () => {
    if (!EDIT.on || !EDIT.ui) return;
    clearTimeout(EDIT.rsT);
    EDIT.rsT = setTimeout(() => {
      edHighlight();
      edHint();
    }, RESIZE_DEBOUNCE_MS);
  });
}

function toggleEditorFromKey() {
  if (EDIT.on) editClose();
  else if (!CAM.intro && !UI.modalOpen() && $("ending").hidden) editOpen();
}

function onEditorKeyDown(e: KeyboardEvent) {
  if (e.code === "F2" && !e.repeat) {
    e.preventDefault();
    toggleEditorFromKey();
    return;
  }
  if (!EDIT.on) return;
  const target = e.target instanceof HTMLElement ? e.target : null;
  const inField = target !== null && EDITOR_FIELD_TAGS.test(target.tagName);
  const mod = e.ctrlKey || e.metaKey;
  if (mod && (e.code === "KeyZ" || e.code === "KeyY")) {
    e.preventDefault();
    edUndo(e.code === "KeyY" || e.shiftKey ? 1 : -1);
    return;
  }
  if (EDIT.modal) {
    if (e.code === "Escape") {
      e.preventDefault();
      edCloseModal();
    }
    return;
  }
  if (inField) {
    if (e.code === "Escape") target?.blur();
    return;
  }
  if (
    target instanceof HTMLButtonElement &&
    (e.code === "Space" || e.code === "Enter")
  )
    return;
  EDIT.keys.add(e.code);
  if (EDITOR_SCROLL_KEYS.includes(e.code)) e.preventDefault();
  if (runEditorShortcut(e, mod)) return;
  if (e.code === "Equal" || e.code === "NumpadAdd")
    setEditorZoom(EDIT.cam.distT * EDITOR_KEY_ZOOM_IN);
  if (e.code === "Minus" || e.code === "NumpadSubtract")
    setEditorZoom(EDIT.cam.distT * EDITOR_KEY_ZOOM_OUT);
}

// Returns true when the key was a shortcut and nothing more should run.
function runEditorShortcut(e: KeyboardEvent, mod: boolean): boolean {
  const drawingLine = !!EDIT.tool && !!EDIT.tool.multi;
  switch (e.code) {
    case "Escape":
      if (EDIT.tool) edSetTool(null);
      else if (EDIT.sel >= 0) edSelect(-1);
      return true;
    case "Delete":
    case "Backspace":
      e.preventDefault();
      if (drawingLine && EDIT.tool!.pts.length) {
        EDIT.tool!.pts.pop();
        edRebuildOv();
      } else edDeleteSel();
      return true;
    case "Enter":
      if (!drawingLine) return false;
      edFinishLine();
      return true;
    case "KeyR":
      if (mod) return false;
      edRotateSel(e.shiftKey ? -ROTATE_STEP_DEG : ROTATE_STEP_DEG);
      return true;
    case "KeyD":
      if (!mod) return false;
      e.preventDefault();
      edDuplicate();
      return true;
    case "KeyF":
      if (mod) return false;
      focusSelection();
      return true;
    case "KeyT":
      if (mod) return false;
      edToggleView();
      return true;
    default:
      return false;
  }
}

function focusSelection() {
  const handle = edSelHandle();
  if (handle && handle.anchor)
    edFly(
      handle.anchor.x,
      handle.anchor.z,
      Math.max(FOCUS_MIN_DIST, handle.anchor.r * FOCUS_RADIUS_FACTOR),
    );
  else if (EDIT.area) edFly(EDIT.area.hdr!.x, EDIT.area.hdr!.z);
}
