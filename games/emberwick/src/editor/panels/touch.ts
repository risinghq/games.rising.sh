// ---- layout breakpoints and the buttons a finger needs where a keyboard would do ---------------
import { $ } from '../../ui/shared.js';
import { AK } from '../../areas/catalogue/kinds.js';
import { EDIT, EditorUi } from '../types_state.js';
import { edRebuildOv } from '../overlay/rebuild.js';
import { edDeleteSel, edDuplicate, edFinishLine, edRotateSel, edSetTool } from '../objects.js';
import { edHint } from './hint.js';


const COMPACT_LAYOUT_MAX_WIDTH_PX = 900;
const PHONE_LAYOUT_MAX_WIDTH_PX = 560;
const TURN_STEP_DEGREES = 45;

export const edIsCoarsePointer = () => matchMedia("(pointer: coarse)").matches;
export const edIsCompactLayout = () => matchMedia(`(max-width: ${COMPACT_LAYOUT_MAX_WIDTH_PX}px)`).matches;
const edIsPhoneWidth = () => matchMedia(`(max-width: ${PHONE_LAYOUT_MAX_WIDTH_PX}px)`).matches;
const edTouchUI = () => edIsCoarsePointer() || innerWidth <= COMPACT_LAYOUT_MAX_WIDTH_PX;

// On a phone the list and the side panel each take most of the screen, so only one is out at a time.
export function edWireTouchControls(ui: EditorUi) {
  const editor = $("editor");
  $("edCollapse").addEventListener("click", () => {
    editor.classList.toggle("side-off");
    if (!editor.classList.contains("side-off") && edIsPhoneWidth()) {
      editor.classList.remove("pal-on");
    }
  });
  $("edPalToggle").addEventListener("click", () => {
    editor.classList.toggle("pal-on");
    if (editor.classList.contains("pal-on") && edIsPhoneWidth()) editor.classList.add("side-off");
  });
  ui.fab.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const button = target ? target.closest("button") : null;
    if (!button || button.disabled) return;
    edRunFabAction(button.dataset.f);
    button.blur();
  });
}

function edRunFabAction(action: string | undefined) {
  const tool = EDIT.tool;
  if (action === "back" && tool && tool.pts.length) {
    tool.pts.pop();
    edRebuildOv();
    edHint();
  }
  if (action === "finish") edFinishLine();
  if (action === "stop") edSetTool(null);
  if (action === "turn") edRotateSel(TURN_STEP_DEGREES);
  if (action === "dup") edDuplicate();
  if (action === "del") edDeleteSel();
  if (action === "more") {
    $("editor").classList.remove("side-off");
    if (edIsPhoneWidth()) $("editor").classList.remove("pal-on");
  }
}

const FAB_BUTTON = {
  back: (canUse: boolean) =>
    `<button class="btn" data-f="back"${canUse ? "" : " disabled"}>Back</button>`,
  finish: (canUse: boolean) =>
    `<button class="btn" data-f="finish"${canUse ? "" : " disabled"}>Finish</button>`,
  cancel: '<button class="btn" data-f="stop">Cancel</button>',
  stopPlacing: '<button class="btn" data-f="stop">Stop placing</button>',
  turn: '<button class="btn" data-f="turn">Turn</button>',
  copy: '<button class="btn" data-f="dup">Copy</button>',
  remove: '<button class="btn danger" data-f="del">Remove</button>',
  details: '<button class="btn" data-f="more">Details</button>',
};

const MIN_POINTS_TO_FINISH_LINE = 2;

function edFabHtml(): string {
  if (!edTouchUI()) return "";
  const tool = EDIT.tool;
  if (tool && tool.multi) {
    return (
      FAB_BUTTON.back(tool.pts.length > 0) +
      FAB_BUTTON.finish(tool.pts.length >= MIN_POINTS_TO_FINISH_LINE) +
      FAB_BUTTON.cancel
    );
  }
  if (tool) return FAB_BUTTON.stopPlacing;
  if (EDIT.area && EDIT.sel >= 0) {
    const canTurn = AK[EDIT.area.objs[EDIT.sel].kind].rot;
    return (
      (canTurn ? FAB_BUTTON.turn : "") + FAB_BUTTON.copy + FAB_BUTTON.remove + FAB_BUTTON.details
    );
  }
  return "";
}

export function edFab() {
  const ui = EDIT.ui;
  if (!ui) return;
  const html = edFabHtml();
  if (html === EDIT.fabHtml) return;
  EDIT.fabHtml = html;
  ui.fab.innerHTML = html;
  ui.fab.hidden = !html;
}
