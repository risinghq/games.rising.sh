import type { EditorProps } from "../areas/types.js";
import { AK } from "../areas/catalogue/kinds.js";
import { IVEG } from "../vegetation/vegetation-types.js";
import type { EditorTool } from "./types-state.js";

export interface EditorDraft {
  kind: string;
  variant: string | null;
  name: string;
  p: EditorProps;
  comment?: string;
  key?: string;
  line0?: number;
  line1?: number;
}

// trees and rocks come out with a random turn and shape (shown in the ghost, kept in the text)
export function edRollLooks(T: EditorTool) {
  const K = AK[T.kind];
  if (!K) return;
  T.autoRot =
    K.cat === "Nature" && K.rot ? Math.floor(Math.random() * 24) * 15 : 0;
  const n = K.plant
    ? IVEG.kinds.get(K.plant({ variant: (T.variant || K.def)! }))?.length || 1
    : 1;
  T.shape = n > 1 ? 1 + Math.floor(Math.random() * n) : 0;
}
export function edToolLooks(T: EditorTool, obj: EditorDraft) {
  const r = T.rot || T.autoRot || 0;
  if (r) obj.p.rot = r;
  if (T.shape) obj.p.shape = T.shape;
}
