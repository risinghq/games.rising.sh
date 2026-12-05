import type { editClose, editOpen } from "./session.js";
import type {
  edGround,
  edPick,
  edScreen,
  editorCamera,
} from "./camera_pick.js";
import type { edAreaAt, edPlaceAt, edSetTool } from "./objects.js";
import type { edUndo } from "./undo.js";
import type { updateEditor } from "./frame.js";
import type { drawAreasOnMap } from "./map.js";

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

// The editor's entry points for the rest of the game. It starts empty so that the systems that
// call into the editor do not import it: assemble.ts fills it at boot.
export const EDITOR = {} as EditorApi;
