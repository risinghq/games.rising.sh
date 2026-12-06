// Editing the world's text from the editor: areas, objects and the placement tool.
export { edSetArea, edAreaAt, edNewArea } from "./area.js";
export {
  edSelect,
  edCommit,
  edLines,
  edReplaceObj,
  edDeleteSel,
  edDuplicate,
  edObjCopy,
} from "./edit.js";
export {
  edSetTool,
  edRotateSel,
  edSnap,
  edPlaceAt,
  edUndoToolPoint,
  edFinishLine,
} from "./tool.js";
