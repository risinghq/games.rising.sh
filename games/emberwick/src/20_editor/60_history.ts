// ---- history ---------------------------------------------------------------------------------------------------------------------
function edHist(a: EditorArea): EditorHist { let H = EDIT.hist.get(a.id); if (!H) EDIT.hist.set(a.id, H = { stack: [a.text], i: 0 }); return H; }
function edPushHist(a: EditorArea) { const H = edHist(a); if (H.stack[H.i] === a.text) return; H.stack.length = H.i + 1; H.stack.push(a.text); H.i++; if (H.stack.length > 300) { H.stack.shift(); H.i--; } edBarState(); }
function edUndo(dir: number) {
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
