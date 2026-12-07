// ---- editor input: pointer ----------------------------------------------------------------------------------------------------
import { clamp } from "../../core/shared.js";
import { camera } from "../../registry/scene.js";
import type { EditorDrag, EditorPick } from "../types-state.js";
import { EDIT } from "../types-state.js";
import { edFly, edGround, edPick, editorCamera } from "../camera-pick.js";
import { edRebuildOv } from "../overlay/rebuild.js";
import {
  edFinishLine,
  edPlaceAt,
  edSelect,
  edSetArea,
  edSetTool,
} from "../objects/index.js";
import {
  CLICK_MAX_PX,
  DRAG_START_PX,
  EDITOR_PITCH_MAX,
  EDITOR_PITCH_MIN,
  EDITOR_WHEEL_ZOOM_IN,
  EDITOR_WHEEL_ZOOM_OUT,
  MOUSE_BUTTON,
  ORBIT_PITCH_PER_PX,
  ORBIT_YAW_PER_PX,
  PINCH_MIN_SPAN_PX,
  PINCH_MOVED_PX,
  TOOL_CLICK_MAX_PX,
  setEditorZoom,
} from "./constants.js";
import { edDragEnd, edDragMove, edDragStart, edSnapW } from "./drag.js";
import { edHint } from "../view-slot.js";

export function bindPointer(el: HTMLCanvasElement) {
  el.addEventListener("wheel", onEditorWheel, { passive: false });
  el.addEventListener("dblclick", onEditorDoubleClick);
  el.addEventListener("pointerdown", (e) => onEditorPointerDown(el, e));
  el.addEventListener("pointermove", onEditorPointerMove);
  el.addEventListener("pointerup", onEditorPointerUp);
  el.addEventListener("pointercancel", onEditorPointerUp);
  el.addEventListener("pointerleave", () => {
    if (EDIT.ghost) EDIT.ghost.group.visible = false;
  });
}

function onEditorWheel(e: WheelEvent) {
  if (!EDIT.on) return;
  e.preventDefault();
  setEditorZoom(
    EDIT.cam.distT *
      (e.deltaY > 0 ? EDITOR_WHEEL_ZOOM_OUT : EDITOR_WHEEL_ZOOM_IN),
  );
}

function onEditorDoubleClick(e: MouseEvent) {
  if (!EDIT.on) return;
  if (EDIT.tool && EDIT.tool.multi) {
    edFinishLine();
    return;
  }
  const picked = edPick(e.clientX, e.clientY);
  if (picked && picked.h && picked.h.anchor)
    edFly(picked.h.anchor.x, picked.h.anchor.z);
}

function touchPair() {
  const [p, q] = [...EDIT.touches.values()];
  if (!p || !q) return null;
  return {
    span: Math.hypot(p.x - q.x, p.y - q.y),
    angle: Math.atan2(q.y - p.y, q.x - p.x),
  };
}

// Two fingers pinch to zoom and twist to turn. Any drag already under way is undone first.
function startPinch(pointerId: number) {
  const pair = touchPair();
  if (!pair) return;
  const { span, angle } = pair;
  const drag = EDIT.drag;
  if (drag && drag.preview && EDIT.ov) EDIT.ov.remove(drag.preview);
  if (drag && drag.h && drag.h.group) drag.h.group.position.set(0, 0, 0);
  EDIT.drag = {
    id: pointerId,
    btn: 0,
    x0: 0,
    y0: 0,
    x: 0,
    y: 0,
    touch: true,
    mode: "pinch",
    d0: span,
    a0: angle,
    dist0: EDIT.cam.distT,
    yaw0: EDIT.cam.yawT,
    moved: PINCH_MOVED_PX,
  };
}

function updatePinch(d: EditorDrag) {
  const pair = touchPair();
  if (!pair) return;
  const { span, angle } = pair;
  setEditorZoom((d.dist0! * d.d0!) / Math.max(PINCH_MIN_SPAN_PX, span));
  EDIT.cam.yawT = d.yaw0! - (angle - d.a0!);
}

function onEditorPointerDown(el: HTMLCanvasElement, e: PointerEvent) {
  if (!EDIT.on) return;
  try {
    el.setPointerCapture(e.pointerId);
  } catch {
    /* synthetic events */
  }
  if (e.pointerType === "touch") {
    EDIT.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (EDIT.touches.size === 2) {
      startPinch(e.pointerId);
      return;
    }
    if (EDIT.touches.size > 2) return;
  }
  EDIT.mx = e.clientX;
  EDIT.my = e.clientY;
  const d: EditorDrag = {
    id: e.pointerId,
    btn: e.button,
    x0: e.clientX,
    y0: e.clientY,
    x: e.clientX,
    y: e.clientY,
    moved: 0,
    mode: null,
    touch: e.pointerType === "touch",
  };
  EDIT.drag = d;
  if (e.button === MOUSE_BUTTON.secondary || e.button === MOUSE_BUTTON.middle) {
    d.mode = e.button === MOUSE_BUTTON.secondary ? "orbit" : "pan";
    d.g = edGround(e.clientX, e.clientY);
    return;
  }
  if (EDIT.tool) {
    d.mode = "tool";
    return;
  }
  const p = edPick(e.clientX, e.clientY);
  d.pick = p;
  if (p && p.pin) d.mode = "area?";
  else if (p && p.point !== undefined) d.mode = "point?";
  else if (p && p.h) d.mode = "move?";
  else {
    d.mode = "pan";
    d.g = edGround(e.clientX, e.clientY);
  }
}

function onEditorPointerMove(e: PointerEvent) {
  if (!EDIT.on) return;
  if (e.pointerType === "touch" && EDIT.touches.has(e.pointerId))
    EDIT.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (EDIT.drag && EDIT.drag.mode === "pinch") {
    updatePinch(EDIT.drag);
    return;
  }
  EDIT.mx = e.clientX;
  EDIT.my = e.clientY;
  EDIT.mT = performance.now();
  const d = EDIT.drag;
  if (!d || d.id !== e.pointerId) return;
  const dx = e.clientX - d.x,
    dy = e.clientY - d.y;
  d.x = e.clientX;
  d.y = e.clientY;
  d.moved += Math.abs(dx) + Math.abs(dy);
  if (d.mode === "orbit") {
    orbitCamera(dx, dy);
    return;
  }
  if (d.mode === "pan") {
    panCamera(d, e.clientX, e.clientY);
    return;
  }
  if (d.moved < DRAG_START_PX) return;
  if (d.mode === "move?" || d.mode === "point?" || d.mode === "area?")
    edDragStart(d);
  if (d.mode === "move" || d.mode === "point" || d.mode === "area")
    edDragMove(d, e.clientX, e.clientY);
}

function orbitCamera(dx: number, dy: number) {
  const C = EDIT.cam;
  C.yawT -= dx * ORBIT_YAW_PER_PX;
  C.pitchT = clamp(
    C.pitchT + dy * ORBIT_PITCH_PER_PX,
    EDITOR_PITCH_MIN,
    EDITOR_PITCH_MAX,
  );
}

// Keeps the grabbed point of ground under the pointer.
function panCamera(d: EditorDrag, cx: number, cy: number) {
  if (!d.g) return;
  const C = EDIT.cam;
  C.goal = null;
  C.yaw = C.yawT;
  C.pitch = C.pitchT;
  C.dist = C.distT;
  editorCamera(0);
  camera.updateMatrixWorld();
  const g = edGround(cx, cy);
  if (!g) return;
  C.tx += d.g.x - g.x;
  C.tz += d.g.z - g.z;
}

function onEditorPointerUp(e: PointerEvent) {
  if (!EDIT.on) return;
  EDIT.touches.delete(e.pointerId);
  if (EDIT.drag && EDIT.drag.mode === "pinch") {
    if (!EDIT.touches.size) EDIT.drag = null;
    return;
  }
  const d = EDIT.drag;
  if (!d || d.id !== e.pointerId) return;
  EDIT.drag = null;
  if (d.mode === "tool" && d.moved < TOOL_CLICK_MAX_PX) {
    useToolAt(e.clientX, e.clientY);
    return;
  }
  if (
    d.mode === "tool" &&
    d.moved >= TOOL_CLICK_MAX_PX &&
    d.btn === MOUSE_BUTTON.primary
  )
    return;
  if (d.btn === MOUSE_BUTTON.secondary && d.moved < CLICK_MAX_PX && EDIT.tool) {
    if (EDIT.tool.multi && EDIT.tool.pts.length >= 2) edFinishLine();
    else edSetTool(null);
    return;
  }
  if (d.mode === "move" || d.mode === "point" || d.mode === "area") {
    edDragEnd(d);
    return;
  }
  if (d.moved < CLICK_MAX_PX && d.btn === MOUSE_BUTTON.primary)
    selectPicked(d.pick);
}

function useToolAt(cx: number, cy: number) {
  const p = edGround(cx, cy);
  if (!p) return;
  if (EDIT.tool!.multi) {
    EDIT.tool!.pts.push([edSnapW(p.x, "x"), edSnapW(p.z, "z")]);
    edRebuildOv();
    edHint();
  } else edPlaceAt(p);
}

function selectPicked(p: EditorPick | null | undefined) {
  if (p && p.h) {
    if (p.h.area !== EDIT.area) edSetArea(p.h.area, { fly: false });
    edSelect(EDIT.area!.objs.indexOf(p.h.obj));
  } else if (!p || p.pin) edSelect(-1);
}
