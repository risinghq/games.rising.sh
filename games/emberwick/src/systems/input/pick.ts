// A click picks the nearest character or interactable within this many pixels.
import { camera, renderer } from "../../world/scene.js";
import { CHARS } from "../../chars/models/parts.js";
import type { Character } from "../../chars/character.js";
import { PARTY, player } from "../../chars/population/placement.js";
import type { ActorGoal } from "../particles.js";
import { _pv } from "../underground.js";
import { interactables } from "../interaction.js";
import { startTalk } from "../../dialog/conversation.js";

const PICK_RADIUS_PX = 44;
const PICK_TALK_REACH = 2.4;
const PICK_THING_REACH = 2.0;
const PICK_STANDING_HEIGHT = 1.0;
const PICK_SEATED_HEIGHT = 0.7;
const PICK_THING_HEIGHT = 0.4;

// What's under the cursor: a character, or one of the interactable things.
export function pickAt(cx: number, cy: number): ActorGoal | null {
  const r = renderer.domElement.getBoundingClientRect();
  let best: ActorGoal | null = null;
  let bestDistance = PICK_RADIUS_PX;
  const test = (x: number, y: number, z: number, it: ActorGoal) => {
    _pv.set(x, y, z).project(camera);
    if (_pv.z > 1) return;
    const sx = r.left + (_pv.x * 0.5 + 0.5) * r.width;
    const sy = r.top + (-_pv.y * 0.5 + 0.5) * r.height;
    const d = Math.hypot(sx - cx, sy - cy);
    if (d < bestDistance) {
      bestDistance = d;
      best = it;
    }
  };
  for (const c of CHARS) {
    if (
      c === player ||
      !c.talkable ||
      !c.root.visible ||
      c.away ||
      PARTY.includes(c as Character)
    ) {
      continue;
    }
    const height =
      c.pose === "stand" ? PICK_STANDING_HEIGHT : PICK_SEATED_HEIGHT;
    test(c.x, c.smoothY + height, c.z, {
      x: c.x,
      z: c.z,
      c,
      reach: PICK_TALK_REACH,
      act: () => startTalk(c),
    });
  }
  for (const it of interactables()) {
    if (it.kind === "npc") continue;
    test(it.x, (it.y ?? player.y) + PICK_THING_HEIGHT, it.z, {
      ...it,
      reach: PICK_THING_REACH,
    });
  }
  return best;
}
