// The nearest thing you can talk to, kindle, draw from or pick up.
import { KFIRES } from "../core/kfires.js";
import { UG } from "../under/state.js";
import { CHARS } from "../chars/models/parts.js";
import type { Character } from "../chars/character.js";
import { PARTY, player } from "../chars/population/placement.js";
import type { ActorInteractable } from "./particles.js";
import { INTERACT, SPOTS } from "./interaction-state.js";
import { CUT } from "./cutaway.js";
import { CAM } from "./camera.js";
import { INPUT } from "./input/state.js";
import { UI } from "../ui/compose.js";
import { G } from "../state.js";
import { DLG, dlgAdvance } from "../dialog/dialogue.js";
import { startTalk } from "../dialog/conversation.js";
import { SCENE } from "../dialog/scene.js";
import { MAGIC } from "../magic/magic-types-config.js";
import { kindleAction } from "../magic/fire/kindling.js";
import { COMBAT } from "../combat/enemy-core/state-stats.js";

/** How near an interactable must be to become the current one, by kind. */
const REACH: Record<string, number> = { fire: 2.6, npc: 2.5 };
const SPOT_REACH = 2.2;
/** How far away a thing is still listed. */
const LIST_RADIUS = 9;

function talkables(): ActorInteractable[] {
  const out: ActorInteractable[] = [];
  for (const c of CHARS) {
    if (
      c === player ||
      !c.talkable ||
      !c.root.visible ||
      c.away ||
      PARTY.includes(c as Character)
    )
      continue;
    if (Math.abs(c.y - player.y) > 1.4) continue;
    const d = Math.hypot(c.x - player.x, c.z - player.z);
    if (d < LIST_RADIUS)
      out.push({
        kind: "npc",
        c,
        d,
        verb: c.verb || "Talk to",
        name: c.name,
        title: c.title,
        x: c.x,
        y: c.y,
        z: c.z,
        act: () => startTalk(c),
      });
  }
  return out;
}

function spotsInReach(): ActorInteractable[] {
  const out: ActorInteractable[] = [];
  for (const s of SPOTS) {
    if (s.done || (s.when && !s.when()) || !!s.ug !== !!UG.zone) continue;
    const d = Math.hypot(s.x - player.x, s.z - player.z) - (s.r || 0);
    if (
      d > LIST_RADIUS ||
      (s.y !== undefined && Math.abs(s.y - player.y) > 2.6)
    )
      continue;
    out.push({
      kind: "spot",
      s,
      d: d - 0.25,
      verb: typeof s.verb === "function" ? s.verb() : s.verb,
      name: typeof s.name === "function" ? s.name() : s.name,
      title: s.title,
      x: s.x,
      y: s.y,
      z: s.z,
      act: () => s.act(),
    });
  }
  return out;
}

/** Fires the lantern can kindle; none are listed before the player has it. */
function kindlableFires(): ActorInteractable[] {
  const out: ActorInteractable[] = [];
  if (!G.flags.lantern) return out;
  for (const f of KFIRES) {
    const d = Math.hypot(f.x - player.x, f.z - player.z);
    if (d > LIST_RADIUS || Math.abs(f.y - player.y) > 3.2 || f.hidden) continue;
    if (!!f.ug !== !!UG.zone) continue;
    if (f.b && CUT.b !== f.b) continue;
    const a = kindleAction(f);
    if (a)
      out.push({
        kind: "fire",
        f,
        d: d + 0.35,
        verb: a.verb,
        name: a.label,
        title: "",
        x: f.x,
        y: f.y,
        z: f.z,
        act: a.act,
      });
  }
  return out;
}

export function interactables(): ActorInteractable[] {
  return [...talkables(), ...spotsInReach(), ...kindlableFires()];
}

export function updateInteract() {
  let best: ActorInteractable | null = null;
  // in reach, then whoever you're facing: in a crowd the nearest shoulder isn't always the person you walked up to
  const fx = Math.sin(player.face),
    fz = Math.cos(player.face);
  const score = (it: ActorInteractable) => {
    const dx = it.x - player.x,
      dz = it.z - player.z,
      l = Math.hypot(dx, dz) || 1;
    return it.d! + (1 - (dx * fx + dz * fz) / l) * 0.6;
  };
  if (!DLG.active && !SCENE.active && !CAM.intro)
    for (const it of interactables())
      if (
        it.d! < (REACH[it.kind] ?? SPOT_REACH) &&
        (!best || score(it) < best.sc!)
      ) {
        best = it;
        best.sc = score(it);
      }
  INTERACT.cur = best;
}
export function interact() {
  if (DLG.active) {
    dlgAdvance();
    return;
  }
  if (SCENE.active || COMBAT.down || MAGIC.drawing || UI.paused) return;
  const it = INTERACT.cur;
  if (it) {
    INPUT.target = null;
    INPUT.goal = null;
    it.act();
  }
}
