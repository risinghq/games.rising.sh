// ---- the top bar: area picker, undo, snap, time, view and exit ---------------------------------
import { escH, qsaAll } from "../../core/shared.js";
import { TIME } from "../../systems/lighting/time-keys.js";
import { $ } from "../../ui/shared.js";
import { G } from "../../state.js";
import { AREAS } from "../../areas/runtime/area-registry/registry.js";
import type { EditorUi } from "../types-state.js";
import { EDIT } from "../types-state.js";
import { editClose } from "../session.js";
import { edNewArea, edSetArea } from "../objects/index.js";
import { edHist } from "../history.js";
import { edUndo } from "../undo.js";
import { edCloseModal } from "../dialogs/modal.js";
import { edExport } from "../dialogs/export.js";
import { edImport } from "../dialogs/import.js";
import { edHelp } from "../dialogs/help.js";

const NEW_AREA_OPTION = "+new";
const EXAMPLE_AREA_OPTION = "+example";
const TIME_BUTTON_TOLERANCE_HOURS = 0.3;

export function edWireTopBar(ui: EditorUi) {
  ui.areaSel.addEventListener("change", () => {
    edPickAreaOption(ui.areaSel);
    ui.areaSel.blur();
  });
  $("edUndo").addEventListener("click", () => edUndo(-1));
  $("edRedo").addEventListener("click", () => edUndo(1));
  $("edSnap").addEventListener("change", (e) => {
    EDIT.snap = +(e.target as HTMLSelectElement).value;
    (e.target as HTMLElement).blur();
  });
  for (const button of qsaAll("[data-edtime]")) {
    button.addEventListener("click", () => {
      TIME.h = Number(button.dataset.edtime);
      syncBar();
      button.blur();
    });
  }
  $("edView").addEventListener("click", (e) => {
    edToggleView();
    (e.currentTarget as HTMLElement).blur();
  });
  $("edExport").addEventListener("click", () => edExport());
  $("edImport").addEventListener("click", () => edImport());
  $("edHelp").addEventListener("click", () => edHelp());
  $("edWalk").addEventListener("click", () => editClose({ walkHere: true }));
  $("edDone").addEventListener("click", () => editClose());
  $("edModal").addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (target && (target.id === "edModal" || target.closest("[data-edclose]")))
      edCloseModal();
  });
}

// The two "new" entries create an area; the select goes back to the current one first.
function edPickAreaOption(select: HTMLSelectElement) {
  const choice = select.value;
  const currentId = EDIT.area?.id || "";
  if (choice === NEW_AREA_OPTION) {
    select.value = currentId;
    edNewArea();
  } else if (choice === EXAMPLE_AREA_OPTION) {
    select.value = currentId;
    edNewArea("example");
  } else {
    edSetArea(AREAS.byId(choice));
  }
}

function edAreaOptions(): string {
  const placeholder = AREAS.list.length
    ? EDIT.area
      ? ""
      : '<option value="">Go to a place…</option>'
    : '<option value="">No places yet</option>';
  const areas = AREAS.list
    .map(
      (a) =>
        `<option value="${a.id}">${escH(a.hdr ? a.hdr.name : a.id)}</option>`,
    )
    .join("");
  return (
    placeholder +
    areas +
    `<option value="${NEW_AREA_OPTION}">＋ New empty area here</option>` +
    `<option value="${EXAMPLE_AREA_OPTION}">＋ Example hamlet here</option>`
  );
}

export function selectArea() {
  const ui = EDIT.ui;
  if (!ui) return;
  ui.areaSel.innerHTML = edAreaOptions();
  ui.areaSel.value = EDIT.area ? EDIT.area.id : "";
}

export function syncBar() {
  const area = EDIT.area;
  const history = area && edHist(area);
  ($("edUndo") as HTMLButtonElement).disabled = !history || history.i <= 0;
  ($("edRedo") as HTMLButtonElement).disabled =
    !history || history.i >= history.stack.length - 1;
  for (const button of qsaAll("[data-edtime]")) {
    const near =
      Math.abs(TIME.h - Number(button.dataset.edtime)) <
      TIME_BUTTON_TOLERANCE_HOURS;
    button.setAttribute("aria-pressed", String(near));
  }
  $("edView").setAttribute("aria-pressed", String(EDIT.view === "top"));
  $("edWalk").hidden = !G.started;
  $("edDone").textContent = EDIT.fromTitle ? "Back to title" : "Done";
}

const TOP_VIEW_PITCH = 1.5;
const ANGLED_VIEW_PITCH = 0.95;

export function edToggleView() {
  EDIT.view = EDIT.view === "top" ? "angled" : "top";
  EDIT.cam.pitchT = EDIT.view === "top" ? TOP_VIEW_PITCH : ANGLED_VIEW_PITCH;
  syncBar();
}
