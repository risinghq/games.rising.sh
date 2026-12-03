// ---- editor input: tuning ---------------------------------------------------------------------------------------------------
const EDITOR_DIST_MIN = 6,
  EDITOR_DIST_MAX = 140;
const KEY_ZOOM_IN = 0.85,
  KEY_ZOOM_OUT = 1.18;
const WHEEL_ZOOM_IN = 0.89,
  WHEEL_ZOOM_OUT = 1.12;
const ORBIT_YAW_PER_PX = 0.006,
  ORBIT_PITCH_PER_PX = 0.005;
const EDITOR_PITCH_MIN = 0.3,
  EDITOR_PITCH_MAX = 1.5;
const PINCH_MIN_SPAN_PX = 20;
const DRAG_START_PX = 5; // a press that moves less than this is still a click
const CLICK_MAX_PX = 6;
const TOOL_CLICK_MAX_PX = 8;
const PINCH_MOVED_PX = 99; // marks a pinch as never a click
const RESIZE_DEBOUNCE_MS = 150;
const ROTATE_STEP_DEG = 15;
const FOCUS_MIN_DIST = 14,
  FOCUS_RADIUS_FACTOR = 4;
const EDITOR_FIELD_TAGS = /INPUT|TEXTAREA|SELECT/;
const EDITOR_SCROLL_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"];
const MOUSE_BUTTON = { primary: 0, middle: 1, secondary: 2 };

function setEditorZoom(dist: number) {
  EDIT.cam.distT = clamp(dist, EDITOR_DIST_MIN, EDITOR_DIST_MAX);
}
