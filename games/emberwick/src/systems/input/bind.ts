import { KEYS } from "./state.js";
import { onKeyDown } from "./keyboard.js";
import {
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onWheel,
} from "./pointer.js";

export function bindInput(el: HTMLElement) {
  addEventListener("keydown", onKeyDown);
  addEventListener("keyup", (e) => KEYS.delete(e.code));
  addEventListener("blur", () => KEYS.clear());
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  el.addEventListener("wheel", onWheel, { passive: false });
  el.addEventListener("pointerdown", (e: PointerEvent) => onPointerDown(el, e));
  el.addEventListener("pointermove", onPointerMove);
  el.addEventListener("pointerup", onPointerUp);
  el.addEventListener("pointercancel", onPointerUp);
}
