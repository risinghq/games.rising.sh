// ---- frame: speech bubbles over heads --------------------------------------------------------------------------------------------
import { UPV, clamp } from "../../core/shared.js";
import { camera } from "../../world/scene.js";
import { _pv } from "../../systems/underground.js";
import type { ActorBubble } from "../shared.js";
import { UI } from "../compose.js";
import { DLG } from "../../dialog/dialogue.js";

const FRAME_BUBBLE_LIFT_PX = 4,
  FRAME_BUBBLE_DEFAULT_WIDTH = 160,
  FRAME_BUBBLE_DEFAULT_HEIGHT = 30,
  FRAME_BUBBLE_GAP_X = 6,
  FRAME_BUBBLE_GAP_Y = 8,
  FRAME_BUBBLE_EDGE_MARGIN = 8,
  FRAME_BUBBLE_FADE_SECONDS = 0.4;

// Ages every bubble, drops the finished ones, and projects the rest to screen space above the speaker's head.
function frameProjectBubbles(dt: number, view: DOMRect) {
  UI.bubbles = UI.bubbles.filter((bubble: ActorBubble) => {
    bubble.t -= dt;
    if (bubble.t <= 0 || !bubble.c.root.visible) {
      bubble.el.remove();
      return false;
    }
    const p = bubble.c.head(_pv).add(UPV).project(camera);
    bubble.off = p.z > 1;
    bubble.sx = (p.x * 0.5 + 0.5) * view.width;
    bubble.sy = (-p.y * 0.5 + 0.5) * view.height - FRAME_BUBBLE_LIFT_PX;
    bubble.w = bubble.el.offsetWidth || FRAME_BUBBLE_DEFAULT_WIDTH;
    bubble.h = bubble.el.offsetHeight || FRAME_BUBBLE_DEFAULT_HEIGHT;
    return true;
  });
}

// Lowest bubble first; each one that overlaps an earlier one is pushed up above it.
function frameNudgeBubblesApart() {
  const visible = UI.bubbles
    .filter((b: ActorBubble) => !b.off)
    .sort((a: ActorBubble, b: ActorBubble) => b.sy! - a.sy!);
  for (let i = 0; i < visible.length; i++) {
    for (let j = 0; j < i; j++) {
      const bubble = visible[i],
        below = visible[j],
        overlapsAcross =
          Math.abs(bubble.sx! - below.sx!) <
          (bubble.w! + below.w!) / 2 + FRAME_BUBBLE_GAP_X,
        top = below.sy! - below.h! - FRAME_BUBBLE_GAP_Y;
      if (overlapsAcross && bubble.sy! > top) bubble.sy = top;
    }
  }
}

function frameBubbleOpacity(bubble: ActorBubble): number {
  if (bubble.off || DLG.active) return 0;
  return bubble.t < FRAME_BUBBLE_FADE_SECONDS
    ? bubble.t / FRAME_BUBBLE_FADE_SECONDS
    : 1;
}

function frameLayoutBubbles(view: DOMRect) {
  for (const bubble of UI.bubbles) {
    const halfWidth = bubble.w! / 2 + FRAME_BUBBLE_EDGE_MARGIN;
    bubble.el.style.opacity = String(frameBubbleOpacity(bubble));
    bubble.el.style.left =
      clamp(bubble.sx!, halfWidth, view.width - halfWidth).toFixed(1) + "px";
    bubble.el.style.top =
      Math.max(bubble.sy!, bubble.h! + FRAME_BUBBLE_EDGE_MARGIN).toFixed(1) +
      "px";
  }
}

export function frameUpdateBubbles(dt: number, view: DOMRect) {
  frameProjectBubbles(dt, view);
  frameNudgeBubblesApart();
  frameLayoutBubbles(view);
}
