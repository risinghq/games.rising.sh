import type { editClose, editOpen } from "../editor/session.js";
import type {
  edGround,
  edPick,
  edScreen,
  editorCamera,
} from "../editor/camera-pick.js";
import type {
  edAreaAt,
  edPlaceAt,
  edSetTool,
} from "../editor/objects/index.js";
import type { edUndo } from "../editor/undo.js";
import type { updateEditor } from "../editor/frame.js";
import type { drawAreasOnMap } from "../editor/map.js";

interface EditorApi {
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
