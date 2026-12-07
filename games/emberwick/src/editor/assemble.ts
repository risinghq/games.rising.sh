import { EDIT } from "./types-state.js";
import { EDITOR } from "../registry/editor.js";
import { editClose, editOpen } from "./session.js";
import { edGround, edPick, edScreen, editorCamera } from "./camera-pick.js";
import { edAreaAt, edPlaceAt, edSetTool } from "./objects/index.js";
import { edUndo } from "./undo.js";
import { updateEditor } from "./frame.js";
import { edBind } from "./input/keyboard.js";
import { drawAreasOnMap } from "./map.js";
import { bindEditorView } from "./view-slot.js";
import { initPanels } from "./panels/init.js";
import { renderHint, refreshPanels } from "./panels/hint.js";
import { selectArea, syncBar } from "./panels/top-bar.js";

// Fills EDITOR and binds the editor's panels at boot. Property descriptors are copied so the
// getters stay live.
export function assembleEditor(): void {
  bindEditorView({
    init: initPanels,
    hint: renderHint,
    refreshAll: refreshPanels,
    barState: syncBar,
    areaSelect: selectArea,
  });
  const parts = {
    get active() {
      return EDIT.on;
    },
    get cameraDistance() {
      return EDIT.cam.dist;
    },
    get currentAreaId() {
      return EDIT.area?.id ?? null;
    },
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
  edBind(); // F2 works from the moment the game is up
}
