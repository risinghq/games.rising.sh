// ---- editor input: dragging objects, points and areas ---------------------------------------------------------------------------
import { terrainH } from "../../core/terrain/height-cache.js";
import type { EditorHandle, EditorPoint } from "../../areas/types.js";
import { aheader } from "../../areas/text/write.js";
import type { EditorDrag } from "../types-state.js";
import { EDIT, editorRuntime } from "../types-state.js";
import { edGround } from "../camera-pick.js";
import { edRibbon } from "../overlay/ribbon.js";
import { edRebuildOv } from "../overlay/rebuild.js";
import {
  edCommit,
  edLines,
  edObjCopy,
  edReplaceObj,
  edSelect,
  edSetArea,
  edSnap,
} from "../objects/index.js";

const DRAG_PREVIEW_ORDER = 26,
  DRAG_PREVIEW_LIFT = 0.15,
  DRAG_PREVIEW_POINT_WIDTH = 0.35;

// snap world points relative to the area's centre, so they come out round in the text
export function edSnapW(v: number, axis: "x" | "z") {
  const a = EDIT.area,
    o = a && a.hdr ? (axis === "x" ? a.hdr.x : a.hdr.z) : 0;
  return o + edSnap(v - o);
}

// move by an amount that leaves the object's own position on the snap grid
function edSnapRel(h: EditorHandle, v: number, axis: "x" | "z") {
  const at = h.obj.p.at || (h.obj.p.points && h.obj.p.points[0]) || [0, 0],
    base = axis === "x" ? at[0] : at[1];
  return edSnap(base + v) - base;
}

export function edDragStart(d: EditorDrag) {
  const p = d.pick,
    g0 = edGround(d.x0, d.y0);
  if (!g0) {
    d.mode = null;
    return;
  }
  d.g0 = g0;
  if (d.mode === "area?") {
    d.mode = "area";
    d.a = p!.pin;
    return;
  }
  const handle = p!.h!,
    index = EDIT.area!.objs.indexOf(handle.obj);
  if (d.mode === "point?") {
    d.mode = "point";
    d.h = handle;
    d.i = p!.point;
    if (index !== EDIT.sel) edSelect(index, { reveal: false });
    return;
  }
  d.mode = "move";
  d.h = handle;
  if (handle.area !== EDIT.area) edSetArea(handle.area, { fly: false });
  edSelect(EDIT.area!.objs.indexOf(handle.obj), { reveal: false });
}

export function edDragMove(d: EditorDrag, cx: number, cy: number) {
  const g = edGround(cx, cy);
  if (!g) return;
  d.dx = g.x - d.g0!.x;
  d.dz = g.z - d.g0!.z;
  if (d.mode === "move") moveObjectPreview(d, g);
  else if (d.mode === "area") moveAreaPreview(d);
  else if (d.mode === "point") bendPointPreview(d);
}

function moveObjectPreview(d: EditorDrag, ground: { x: number; z: number }) {
  const h = d.h!,
    sx = edSnapRel(h, d.dx!, "x"),
    sz = edSnapRel(h, d.dz!, "z");
  const ax = h.anchor ? h.anchor.x : ground.x,
    az = h.anchor ? h.anchor.z : ground.z;
  if (h.group)
    h.group.position.set(sx, terrainH(ax + sx, az + sz) - terrainH(ax, az), sz);
  d.sx = sx;
  d.sz = sz;
  if (EDIT.selMesh) EDIT.selMesh.position.set(sx, 0, sz);
}

function moveAreaPreview(d: EditorDrag) {
  const a = d.a!,
    sx = Math.round(d.dx!),
    sz = Math.round(d.dz!);
  for (const h of a.handles) if (h.group) h.group.position.set(sx, 0, sz);
  for (const c of EDIT.ov?.children ?? []) {
    if (c.userData.area !== a) continue;
    const base = c.userData.base;
    if (base) c.position.set(base.x + sx, base.y, base.z + sz);
    else c.position.set(sx, 0, sz);
  }
  d.sx = sx;
  d.sz = sz;
}

// redraw just the line being bent
function bendPointPreview(d: EditorDrag) {
  const a = EDIT.area!,
    o = a.objs[EDIT.sel];
  if (!o || !o.p.points) return;
  const pt = o.p.points[d.i!];
  if (!pt) return;
  const x = edSnap(pt[0] + d.dx!),
    z = edSnap(pt[1] + d.dz!);
  d.np = [x, z];
  const pts = o.p.points.map(
    (q: EditorPoint, k: number) =>
      (k === d.i
        ? [a.hdr!.x + x, a.hdr!.z + z]
        : [a.hdr!.x + q[0], a.hdr!.z + q[1]]) as EditorPoint,
  );
  clearDragPreview(d);
  const runtime = editorRuntime();
  if (!runtime) return;
  const width =
    o.kind === "path" ? (o.p.width ?? 2.4) : DRAG_PREVIEW_POINT_WIDTH;
  d.preview = edRibbon(pts, false, width, runtime.mats.draw, {
    order: DRAG_PREVIEW_ORDER,
    lift: DRAG_PREVIEW_LIFT,
    round: true,
  });
  EDIT.ov?.add(d.preview);
}

function clearDragPreview(d: EditorDrag) {
  if (!d.preview) return;
  EDIT.ov?.remove(d.preview);
  d.preview.geometry.dispose();
}

export function edDragEnd(d: EditorDrag) {
  clearDragPreview(d);
  if (d.mode === "move" && d.sx !== undefined) commitObjectMove(d);
  else if (d.mode === "point" && d.np) {
    const c = edObjCopy(EDIT.sel);
    c.p.points![d.i!] = d.np;
    edReplaceObj(EDIT.sel, c);
  } else if (d.mode === "area" && (d.sx || d.sz)) commitAreaMove(d);
  else edRebuildOv();
}

function commitObjectMove(d: EditorDrag) {
  const i = EDIT.area!.objs.indexOf(d.h!.obj),
    sx = d.sx!,
    sz = d.sz!;
  if (i < 0 || (!sx && !sz)) {
    if (d.h!.group) d.h!.group!.position.set(0, 0, 0);
    edRebuildOv();
    return;
  }
  const shift = ([x, z]: EditorPoint): EditorPoint => [
    edSnap(x + sx),
    edSnap(z + sz),
  ];
  const c = edObjCopy(i);
  if (c.p.at) c.p.at = [edSnap(c.p.at![0] + sx), edSnap(c.p.at![1] + sz)];
  if (c.p.points) c.p.points = c.p.points!.map(shift);
  if (c.p.route) c.p.route = c.p.route!.map(shift);
  edReplaceObj(i, c);
}

function commitAreaMove(d: EditorDrag) {
  const a = EDIT.area!,
    lines = edLines(a),
    hd = { ...a.hdr!, x: a.hdr!.x + d.sx!, z: a.hdr!.z + d.sz! };
  const headerAt = a.hdr!.line;
  if (headerAt !== undefined && /^\s*area\b/i.test(lines[headerAt] || ""))
    lines[headerAt] = aheader(hd);
  else lines.unshift(aheader(hd));
  edCommit(lines.join("\n"));
}
