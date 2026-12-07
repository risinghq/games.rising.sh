import { player } from "../../registry/placement.js";
import type { ActorInput } from "../particles.js";
import { CAM } from "../../registry/cam.js";
import { INPUT, screenToGround, zoomCamera } from "./state.js";
import { castSpellKey, clickAt } from "./actions.js";
import { UI } from "../../registry/ui.js";
import { G } from "../../state.js";
import { DLG } from "../../dialog/dialogue.js";
import { SCENE } from "../../registry/cutscene.js";
import { EDITOR } from "../../registry/editor.js";

const WHEEL_ZOOM_OUT = 1.1;
const WHEEL_ZOOM_IN = 0.9;
// A pointer that travelled less than this (in px) and lifted is a click.
const CLICK_MAX_TRAVEL = 8;
// A shift-drag with the left button turns the camera once it has travelled this far.
const ROTATE_DRAG_MIN_TRAVEL = 12;
const ROTATE_PER_PX = 0.006;
const JOY_MAX_RADIUS = 55;
const JOY_DEADZONE = 6;
const JOY_TAP_MAX_TRAVEL = 10;
const JOY_TAP_MAX_MS = 350;

export function onWheel(e: WheelEvent) {
  e.preventDefault();
  if (EDITOR.active) return;
  zoomCamera(e.deltaY > 0 ? WHEEL_ZOOM_OUT : WHEEL_ZOOM_IN);
}

// A mouse starts a drag; a finger starts the virtual joystick.
export function onPointerDown(el: HTMLElement, e: PointerEvent) {
  if (EDITOR.active) return;
  el.setPointerCapture?.(e.pointerId);
  const now = performance.now();
  if (e.pointerType === "mouse") {
    INPUT.drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      btn: e.button,
      moved: 0,
      t: now,
    };
  } else {
    INPUT.joy = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      x: e.clientX,
      y: e.clientY,
      t: now,
      moved: 0,
    };
    UI.joyShow(e.clientX, e.clientY);
  }
}

export function onPointerMove(e: PointerEvent) {
  if (EDITOR.active) return;
  if (e.pointerType === "mouse") {
    INPUT.mx = e.clientX;
    INPUT.my = e.clientY;
    INPUT.mT = performance.now();
  }
  const drag = INPUT.drag;
  if (drag && drag.id === e.pointerId) dragCamera(drag, e);
  const joy = INPUT.joy;
  if (joy && joy.id === e.pointerId) moveJoystick(joy, e);
}

function dragCamera(drag: NonNullable<ActorInput["drag"]>, e: PointerEvent) {
  const dx = e.clientX - drag.x;
  drag.moved += Math.abs(dx) + Math.abs(e.clientY - drag.y);
  drag.x = e.clientX;
  drag.y = e.clientY;
  const rightDrag = drag.btn === 2;
  const shiftDrag =
    drag.btn === 0 && drag.moved > ROTATE_DRAG_MIN_TRAVEL && e.shiftKey;
  if (rightDrag || shiftDrag) CAM.yawT -= dx * ROTATE_PER_PX;
}

function moveJoystick(joy: NonNullable<ActorInput["joy"]>, e: PointerEvent) {
  joy.x = e.clientX;
  joy.y = e.clientY;
  joy.moved = Math.max(joy.moved, Math.hypot(joy.x - joy.x0, joy.y - joy.y0));
  const dx = joy.x - joy.x0;
  const dy = joy.y - joy.y0;
  const len = Math.hypot(dx, dy);
  const strength = Math.min(1, len / JOY_MAX_RADIUS);
  INPUT.jx = len > JOY_DEADZONE ? (dx / len) * strength : 0;
  INPUT.jy = len > JOY_DEADZONE ? (-dy / len) * strength : 0;
  UI.joyMove(dx, dy);
}

// A short left tap clicks; a short right tap casts the wisp at the pointer.
export function onPointerUp(e: PointerEvent) {
  if (EDITOR.active) {
    INPUT.drag = null;
    INPUT.joy = null;
    return;
  }
  const drag = INPUT.drag;
  if (drag && drag.id === e.pointerId) {
    const tapped = drag.moved < CLICK_MAX_TRAVEL;
    if (drag.btn === 0 && tapped) clickAt(e.clientX, e.clientY);
    if (
      drag.btn === 2 &&
      tapped &&
      G.spells.wisp &&
      !DLG.active &&
      !SCENE.active
    ) {
      const p = screenToGround(e.clientX, e.clientY, player.y);
      if (p) castSpellKey(4, p.x, p.z);
    }
    INPUT.drag = null;
  }
  const joy = INPUT.joy;
  if (joy && joy.id === e.pointerId) {
    const tapped =
      joy.moved < JOY_TAP_MAX_TRAVEL &&
      performance.now() - joy.t < JOY_TAP_MAX_MS;
    if (tapped) clickAt(e.clientX, e.clientY);
    INPUT.joy = null;
    INPUT.jx = INPUT.jy = 0;
    UI.joyHide();
  }
}
