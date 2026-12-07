import { EDIT } from "./types-state.js";
import { edHist } from "./history.js";
import { edCommit } from "./objects/index.js";
import { edFlushText } from "./text.js";

export function edUndo(dir: number) {
  const ae = document.activeElement,
    ui = EDIT.ui;
  if (ae && ui && ui.insp.contains(ae)) (ae as HTMLElement).blur(); // so the panel shows what the undo brought back
  edFlushText();
  const a = EDIT.area;
  if (!a) return;
  const H = edHist(a),
    j = H.i + dir;
  if (j < 0 || j >= H.stack.length) return;
  H.i = j;
  const sel = EDIT.sel;
  edCommit(H.stack[j]!, { noHist: true, sel });
}
