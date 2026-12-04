// ---- area registry: saving and loading ------------------------------------------------------------------------------------------
import { AREA_KEY, EditorArea, EditorSavedData, parseEditorSavedData } from '../../types.js';
import { AREAS } from './registry.js';
import { EDITOR } from '../../../editor/api.js';

const AREA_STORAGE_VERSION = 1;
export const AREA_SAVE_DELAY_MS = 350;

export function newEditorArea(id: string, text: string): EditorArea {
  return { id, text, hdr: null, objs: [], errs: [], handles: [] };
}

export function readSavedAreas(): EditorSavedData | null {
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

export function writeAreasNow() {
  try {
    localStorage.setItem(AREA_KEY, serializeAreas());
  } catch (error: unknown) {
    // Storage is full or private: the editor says so.
    AREAS.saveErr = error;
  }
}
