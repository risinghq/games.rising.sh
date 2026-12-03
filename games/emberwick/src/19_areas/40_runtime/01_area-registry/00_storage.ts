// ---- area registry: saving and loading ------------------------------------------------------------------------------------------
const AREA_STORAGE_VERSION = 1,
  AREA_SAVE_DELAY_MS = 350;

function newEditorArea(id: string, text: string): EditorArea {
  return { id, text, hdr: null, objs: [], errs: [], handles: [] };
}

function readSavedAreas(): EditorSavedData | null {
  try {
    return parseEditorSavedData(JSON.parse(localStorage.getItem(AREA_KEY) || "null"));
  } catch {
    return null;
  }
}

function serializeAreas(): string {
  return JSON.stringify({
    v: AREA_STORAGE_VERSION,
    next: AREAS.next,
    cur: EDITOR.currentAreaId ?? AREAS.cur,
    areas: AREAS.list.map((area) => ({ id: area.id, text: area.text })),
  });
}

function writeAreasNow() {
  try {
    localStorage.setItem(AREA_KEY, serializeAreas());
  } catch (error: unknown) {
    // Storage is full or private: the editor says so.
    AREAS.saveErr = error;
  }
}
