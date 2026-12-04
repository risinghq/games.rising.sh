import { EDIT } from './types_state.js';
import { EDITOR } from './api.js';
import { editClose, editOpen } from './session.js';
import { edGround, edPick, edScreen, editorCamera } from './camera_pick.js';
import { edAreaAt, edPlaceAt, edSetTool } from './objects.js';
import { edUndo } from './undo.js';
import { updateEditor } from './frame.js';
import { drawAreasOnMap } from './map.js';
import { bindEditorView } from './view_slot.js';
import { edInit } from './panels/init.js';
import { edHint, edRefreshAll } from './panels/hint.js';
import { edAreaSelect, edBarState } from './panels/top_bar.js';

// Fills EDITOR and binds the editor's panels at boot. Property descriptors are copied so the
// getters stay live.
export function assembleEditor(): void {
  bindEditorView({
    init: edInit,
    hint: edHint,
    refreshAll: edRefreshAll,
    barState: edBarState,
    areaSelect: edAreaSelect,
  });
  const parts = {
    get active() { return EDIT.on; },
    get cameraDistance() { return EDIT.cam.dist; },
    get currentAreaId() { return EDIT.area?.id ?? null; },
    open: editOpen,
    close: editClose,
    camera: editorCamera,
    ground: edGround,
    screen: edScreen,
    pick: edPick,
    setTool: edSetTool,
    placeAt: edPlaceAt,
    areaAt: edAreaAt,
    undo: edUndo,
    update: updateEditor,
    drawAreasOnMap,
  };
  Object.defineProperties(EDITOR, Object.getOwnPropertyDescriptors(parts));
}
