import type { EditorOpts } from "./types-state.js";

interface EditorView {
  init(): void;
  hint(): void;
  refreshAll(opts?: EditorOpts): void;
  barState(): void;
  areaSelect(): void;
}

// The panels draw the editor's state, and the editor's model calls them after every change. The
// model reaches them through this slot so that it does not import the panels, which import it.
let view: EditorView | null = null;

export function bindEditorView(panels: EditorView): void {
  view = panels;
}

const bound = (): EditorView => {
  if (!view) throw new Error("editor view used before assembleEditor()");
  return view;
};

export const edInit = (): void => bound().init();
export const edHint = (): void => bound().hint();
export const edRefreshAll = (opts?: EditorOpts): void =>
  bound().refreshAll(opts);
export const edBarState = (): void => bound().barState();
export const edAreaSelect = (): void => bound().areaSelect();
