import type { EditorHandle } from "../areas/types.js";
import { EDIT } from "./types-state.js";

export function edSelHandle(): EditorHandle | null {
  const area = EDIT.area;
  if (!area || EDIT.sel < 0) return null;
  const object = area.objs[EDIT.sel];
  return object
    ? area.handles.find((handle) => handle.obj === object) || null
    : null;
}
