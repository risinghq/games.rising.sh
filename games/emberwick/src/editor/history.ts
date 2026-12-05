// ---- history ---------------------------------------------------------------------------------------------------------------------
import type { EditorArea } from "../areas/types.js";
import type { EditorHist } from "./types_state.js";
import { EDIT } from "./types_state.js";

export function edHist(a: EditorArea): EditorHist {
  let H = EDIT.hist.get(a.id);
  if (!H) EDIT.hist.set(a.id, (H = { stack: [a.text], i: 0 }));
  return H;
}
export function edPushHist(a: EditorArea) {
  const H = edHist(a);
  if (H.stack[H.i] === a.text) return;
  H.stack.length = H.i + 1;
  H.stack.push(a.text);
  H.i++;
  if (H.stack.length > 300) {
    H.stack.shift();
    H.i--;
  }
}
