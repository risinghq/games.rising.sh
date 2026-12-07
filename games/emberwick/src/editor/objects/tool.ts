import { qsaAll } from "../../core/shared.js";
import { renderer } from "../../registry/scene.js";
import { UI } from "../../registry/ui.js";
import type { EditorPoint } from "../../areas/types.js";
import { AK } from "../../areas/catalogue/kinds.js";
import { AREAS } from "../../areas/runtime/area-registry/registry.js";
import { EDIT } from "../types-state.js";
import { edRollLooks, edToolLooks } from "../tool-looks.js";
import { ED_NAMES } from "../ui-assets.js";
import { edRebuildOv } from "../overlay/rebuild.js";
import { edGhostBuild, edGhostClear } from "../ghost.js";
import { edHint } from "../view-slot.js";
import { renderInspectorSlot as edRenderInspector } from "../inspector/render-slot.js";
import { edReplaceObj, edAddObj, edObjCopy } from "./edit.js";
import { edAreaAt } from "./area.js";

export function edSetTool(
  t: { kind: string; variant: string | null; rot?: number } | null,
) {
  edGhostClear();
  EDIT.tool = t ? { ...t, pts: [], rot: t.rot || 0 } : null;
  const kind = t && AK[t.kind];
  if (kind) {
    EDIT.tool!.multi = kind.multi;
    edRollLooks(EDIT.tool!);
  }
  for (const b of qsaAll(".ed-item"))
    b.setAttribute("aria-pressed", String(!!t && b.dataset.kind === t.kind));
  renderer.domElement.style.cursor = t ? "copy" : "";
  if (EDIT.ui) edRenderInspector();
  edHint();
  edRebuildOv();
}

export function edRotateSel(d: number) {
  const T = EDIT.tool;
  if (T && !T.multi) {
    T.rot = ((((T.rot || 0) + d) % 360) + 360) % 360;
    if (EDIT.ghost)
      edGhostBuild({
        x: EDIT.ghost.x + EDIT.ghost.group.position.x,
        z: EDIT.ghost.z + EDIT.ghost.group.position.z,
      });
    edHint();
    return;
  }
  const i = EDIT.sel,
    a = EDIT.area;
  const o = a?.objs[i];
  if (!o || !AK[o.kind]?.rot) return;
  const c = edObjCopy(i);
  c.p.rot = ((((c.p.rot || 0) + d) % 360) + 360) % 360;
  if (!c.p.rot) delete c.p.rot;
  edReplaceObj(i, c);
}

export const edSnap = (v: number) =>
  EDIT.snap ? Math.round(v / EDIT.snap) * EDIT.snap : Math.round(v * 100) / 100;

export function edPlaceAt(p: { x: number; z: number }) {
  const T = EDIT.tool;
  if (!T) return;
  const a = edAreaAt(p.x, p.z);
  const K = AK[T.kind];
  if (!K) return;
  const obj = {
    kind: T.kind,
    variant: T.variant || (K.variants ? K.def : null),
    name: "",
    p: { at: [edSnap(p.x - a.hdr!.x), edSnap(p.z - a.hdr!.z)] as EditorPoint },
  };
  edToolLooks(T, obj);
  if (T.kind === "npc") {
    const used = new Set(AREAS.handles().map((h) => h.obj.name));
    obj.name = ED_NAMES.find((n) => !used.has(n)) || "Stranger";
  }
  edAddObj(obj, { select: !K.sticky });
  if (!K.sticky) edSetTool(null);
  else {
    edRollLooks(T);
    edGhostClear();
  } // the next one comes out a little different
}

export function edUndoToolPoint() {
  const T = EDIT.tool;
  if (!T || !T.pts.length) return;
  T.pts.pop();
  edRebuildOv();
  edHint();
}

export function edFinishLine() {
  const T = EDIT.tool;
  if (!T || !T.multi) return;
  if (T.pts.length < 2) {
    UI.toast(
      "Not yet",
      "Click at least two points along the line, then press Enter.",
      "info",
      2.5,
    );
    return;
  }
  const a = edAreaAt(T.pts[0]![0], T.pts[0]![1]);
  const obj = {
    kind: T.kind,
    variant: null,
    name: "",
    p: {
      points: T.pts.map(
        ([x, z]) => [edSnap(x - a.hdr!.x), edSnap(z - a.hdr!.z)] as EditorPoint,
      ),
    },
  };
  T.pts = [];
  T.cur = null;
  edAddObj(obj);
  edSetTool(null);
}
