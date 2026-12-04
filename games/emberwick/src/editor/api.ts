import { EDIT } from './types_state.js';
import { editClose, editOpen } from './session.js';
import { edGround, edPick, edScreen, editorCamera } from './camera_pick.js';
import { edAreaAt, edPlaceAt, edSetTool } from './objects.js';
import { edUndo } from './history.js';
import { updateEditor } from './frame.js';
import { drawAreasOnMap } from './map.js';

export interface EditorApi {
  readonly active: boolean;
  readonly cameraDistance: number;
  readonly currentAreaId: string | null;
  open: typeof editOpen;
  close: typeof editClose;
  camera: typeof editorCamera;
  ground: typeof edGround;
  screen: typeof edScreen;
  pick: typeof edPick;
  setTool: typeof edSetTool;
  placeAt: typeof edPlaceAt;
  areaAt: typeof edAreaAt;
  undo: typeof edUndo;
  update: typeof updateEditor;
  drawAreasOnMap: typeof drawAreasOnMap;
}

export const EDITOR: EditorApi = {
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
