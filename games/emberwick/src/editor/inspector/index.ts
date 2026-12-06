import { $ } from "../../ui/shared.js";
import type {
  EditorArea,
  EditorKind,
  EditorObject,
} from "../../areas/types.js";
import { AK } from "../../areas/catalogue/kinds.js";
import { AREAS } from "../../areas/runtime/area-registry/registry.js";
import { EDIT } from "../types_state.js";
import { edNewArea, edObjCopy, edReplaceObj } from "../objects/index.js";
import type { EditorDraft } from "../tool_looks.js";
import { edAppendKindHeader } from "./kind_header.js";
import { edAreaInspector } from "../inspector_area.js";
import { edToolInspector } from "../inspector_views.js";
import {
  edAppendObjectNameFields,
  edAppendObjectPlacementFields,
  edAppendObjectPropertyFields,
} from "./object_fields.js";
import {
  edAppendMultiPointControls,
  edAppendObjectActions,
} from "./object_actions.js";

import { bindInspectorRender } from "./render_slot.js";

export type EditorObjectUpdate = (
  update: (draft: EditorDraft) => void,
  delay?: number,
) => void;

export function edRenderInspector(): void {
  const box = EDIT.ui?.insp;
  if (!box) return;

  box.innerHTML = "";
  if (EDIT.tool) {
    edToolInspector(box);
    return;
  }

  const area = EDIT.area;
  if (!area) {
    edEmptyInspector(box);
    return;
  }

  const selectedObject = area.objs[EDIT.sel];
  if (!selectedObject) {
    edAreaInspector(box, area);
    return;
  }

  edObjectInspector(box, area, selectedObject);
}

bindInspectorRender(edRenderInspector);

function edEmptyInspector(box: HTMLElement): void {
  const hasAreas = AREAS.list.length > 0;
  box.innerHTML = hasAreas
    ? `<div class="ed-empty"><p>None of your places is here.</p><p>Choose one from the list at the top to go to it, or pick something on the left and click the ground to start a new place right here. There’s also <button class="btn" id="edEx">an example hamlet</button> to take apart.</p></div>`
    : `<div class="ed-empty"><p>You haven’t made any places yet.</p><p>Choose something from the list on the left and click the ground: a new place begins wherever you put it. Or start from <button class="btn" id="edEx">an example hamlet</button>.</p></div>`;

  $("edEx").addEventListener("click", () => edNewArea("example"));
}

function edObjectInspector(
  box: HTMLElement,
  area: EditorArea,
  object: EditorObject,
): void {
  const kind = AK[object.kind];
  const handle = area.handles.find((candidate) => candidate.obj === object);
  const updateObject = edCreateObjectUpdate(object);

  edAppendKindHeader(box, kind);
  if (handle?.err) edAppendObjectBuildError(box, handle.err);
  edAppendObjectFields(box, object, kind, updateObject);
  edAppendObjectActions(box);
}

function edAppendObjectBuildError(box: HTMLElement, message: string): void {
  const error = document.createElement("div");
  error.className = "ed-ierr";
  error.textContent = `It couldn’t be built: ${message}`;
  box.appendChild(error);
}

function edCreateObjectUpdate(object: EditorObject): EditorObjectUpdate {
  return (update, delay) => {
    const draft = edObjCopy(EDIT.sel);
    update(draft);
    clearTimeout(EDIT.inspT);

    const applyUpdate = () => {
      const selectedIndex = EDIT.area!.objs.indexOf(object);
      edReplaceObj(selectedIndex >= 0 ? selectedIndex : EDIT.sel, draft);
    };

    if (delay) EDIT.inspT = setTimeout(applyUpdate, delay);
    else applyUpdate();
  };
}

function edAppendObjectFields(
  box: HTMLElement,
  object: EditorObject,
  kind: EditorKind,
  update: EditorObjectUpdate,
): void {
  const fields = document.createElement("div");
  fields.className = "ed-fields";
  box.appendChild(fields);

  edAppendObjectNameFields(fields, object, kind, update);
  edAppendObjectPlacementFields(fields, object, kind, update);
  edAppendObjectPropertyFields(fields, object, kind, update);

  if (kind.multi) edAppendMultiPointControls(fields, object, update);
}
