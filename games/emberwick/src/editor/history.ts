// ---- history ---------------------------------------------------------------------------------------------------------------------
import { EditorArea } from '../areas/types.js';
import { EDIT, EditorHist } from './types_state.js';
import { edCommit } from './objects.js';
import { edBarState } from './panels/top_bar.js';
import { edFlushText } from './text.js';

export function edHist(a: EditorArea): EditorHist { let H = EDIT.hist.get(a.id); if (!H) EDIT.hist.set(a.id, H = { stack: [a.text], i: 0 }); return H; }
export function edPushHist(a: EditorArea) { const H = edHist(a); if (H.stack[H.i] === a.text) return; H.stack.length = H.i + 1; H.stack.push(a.text); H.i++; if (H.stack.length > 300) { H.stack.shift(); H.i--; } edBarState(); }
export function edUndo(dir: number) {
  const ae = document.activeElement, ui = EDIT.ui; if (ae && ui && ui.insp.contains(ae)) (ae as HTMLElement).blur();   // so the panel shows what the undo brought back
  edFlushText();
  const a = EDIT.area; if (!a) return;
  const H = edHist(a), j = H.i + dir;
  if (j < 0 || j >= H.stack.length) return;
  H.i = j;
  const sel = EDIT.sel;
  edCommit(H.stack[j], { noHist: true, sel });
  edBarState();
}
