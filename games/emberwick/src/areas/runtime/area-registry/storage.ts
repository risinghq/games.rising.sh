// ---- area registry: saving and loading ------------------------------------------------------------------------------------------
import type { EditorArea, EditorSavedData } from "../../types.js";
import { AREA_KEY, parseEditorSavedData } from "../../types.js";
import { EDITOR } from "@/editor/api.js";

const AREA_STORAGE_VERSION = 1;
export const AREA_SAVE_DELAY_MS = 350;

export function newEditorArea(id: string, text: string): EditorArea {
  return { id, text, hdr: null, objs: [], errs: [], handles: [] };
}

export function readSavedAreas(): EditorSavedData | null {
  try {
    return parseEditorSavedData(
      JSON.parse(localStorage.getItem(AREA_KEY) || "null"),
    );
  } catch {
    return null;
  }
}

export interface SavableAreas {
  next: number;
  cur: string | null;
  list: EditorArea[];
  saveErr: unknown;
}

function serializeAreas(areas: SavableAreas): string {
  return JSON.stringify({
    v: AREA_STORAGE_VERSION,
    next: areas.next,
    cur: EDITOR.currentAreaId ?? areas.cur,
    areas: areas.list.map((area) => ({ id: area.id, text: area.text })),
  });
}

export function writeAreasNow(areas: SavableAreas) {
  try {
    localStorage.setItem(AREA_KEY, serializeAreas(areas));
  } catch (error: unknown) {
    // Storage is full or private: the editor says so.
    areas.saveErr = error;
  }
}
