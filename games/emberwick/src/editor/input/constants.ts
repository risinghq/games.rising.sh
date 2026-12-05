// ---- editor input: tuning ---------------------------------------------------------------------------------------------------
import { clamp } from "../../core/shared.js";
import { EDIT } from "../types_state.js";

export const EDITOR_DIST_MIN = 6,
  EDITOR_DIST_MAX = 140;
export const EDITOR_KEY_ZOOM_IN = 0.85,
  EDITOR_KEY_ZOOM_OUT = 1.18;
export const EDITOR_WHEEL_ZOOM_IN = 0.89,
  EDITOR_WHEEL_ZOOM_OUT = 1.12;
export const ORBIT_YAW_PER_PX = 0.006,
  ORBIT_PITCH_PER_PX = 0.005;
export const EDITOR_PITCH_MIN = 0.3,
  EDITOR_PITCH_MAX = 1.5;
export const PINCH_MIN_SPAN_PX = 20;
export const DRAG_START_PX = 5; // a press that moves less than this is still a click
export const CLICK_MAX_PX = 6;
export const TOOL_CLICK_MAX_PX = 8;
export const PINCH_MOVED_PX = 99; // marks a pinch as never a click
export const RESIZE_DEBOUNCE_MS = 150;
export const ROTATE_STEP_DEG = 15;
export const FOCUS_MIN_DIST = 14,
  FOCUS_RADIUS_FACTOR = 4;
export const EDITOR_FIELD_TAGS = /INPUT|TEXTAREA|SELECT/;
export const EDITOR_SCROLL_KEYS = [
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
  "Tab",
];
export const MOUSE_BUTTON = { primary: 0, middle: 1, secondary: 2 };

export function setEditorZoom(dist: number) {
  EDIT.cam.distT = clamp(dist, EDITOR_DIST_MIN, EDITOR_DIST_MAX);
}
