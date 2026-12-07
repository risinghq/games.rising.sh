// ---- frame: the arrow toward the objective ---------------------------------------------------------------------------------------
import type * as THREE from "three";
import { camera } from "../../registry/scene.js";
import { UG } from "../../under/state.js";
import { player } from "../../registry/placement.js";
import { _pv } from "../../systems/underground.js";
import { $ } from "../../core/dom.js";
import { _pv2 } from "../support.js";
import { UI } from "../../registry/ui.js";
import { DLG } from "../../dialog/dialogue.js";
import { SCENE } from "../../registry/cutscene.js";

const FRAME_POINTER_RADIUS_PX = 46,
  FRAME_POINTER_MIN_DISTANCE = 9,
  FRAME_POINTER_CHEST_HEIGHT = 0.9,
  FRAME_POINTER_PROBE_FRACTION = 0.01;

function frameToScreen(
  point: THREE.Vector3,
  view: DOMRect,
): { x: number; y: number } {
  return {
    x: (point.x * 0.5 + 0.5) * view.width,
    y: (-point.y * 0.5 + 0.5) * view.height,
  };
}

// The screen angle from the player toward the target, found by projecting a point a little way along the line.
function framePointerAngle(target: { x: number; z: number }, view: DOMRect) {
  const chest = player.smoothY + FRAME_POINTER_CHEST_HEIGHT,
    from = frameToScreen(
      _pv.set(player.x, chest, player.z).project(camera),
      view,
    ),
    probe = _pv2
      .set(
        player.x + (target.x - player.x) * FRAME_POINTER_PROBE_FRACTION,
        chest,
        player.z + (target.z - player.z) * FRAME_POINTER_PROBE_FRACTION,
      )
      .project(camera),
    to = frameToScreen(probe, view);
  return { from, angle: Math.atan2(to.y - from.y, to.x - from.x) };
}

function frameOtherLevelHint(target: { ug?: boolean }): string {
  return target.ug ? "below ground" : "up on the surface";
}

export function frameUpdateObjectivePointer(view: DOMRect) {
  const target = UI.trackTarget(),
    arrow = $("pointer"),
    onThisLevel = !!target && !!target.ug === !!UG.zone,
    distance = target
      ? Math.hypot(target.x - player.x, target.z - player.z)
      : 0;
  if (
    target &&
    !DLG.active &&
    !SCENE.active &&
    onThisLevel &&
    distance > FRAME_POINTER_MIN_DISTANCE
  ) {
    const { from, angle } = framePointerAngle(target, view);
    arrow.style.display = "block";
    arrow.style.left =
      (from.x + Math.cos(angle) * FRAME_POINTER_RADIUS_PX).toFixed(1) + "px";
    arrow.style.top =
      (from.y + Math.sin(angle) * FRAME_POINTER_RADIUS_PX).toFixed(1) + "px";
    arrow.style.transform = `rotate(${angle.toFixed(3)}rad)`;
    $("trackDist").textContent = `${Math.round(distance)} m`;
    return;
  }
  arrow.style.display = "none";
  $("trackDist").textContent =
    target && !onThisLevel ? frameOtherLevelHint(target) : "";
}
