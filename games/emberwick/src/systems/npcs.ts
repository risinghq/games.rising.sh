// ---- NPCs --------------------------------------------------------------------------------------------
import { clamp, dampA, dampf, pick, rnd } from "../core/shared.js";
import { groundAt } from "../core/terrain/ground.js";
import { moveChar } from "../core/terrain/movement.js";
import { UG } from "../under/state.js";
import { ANIMALS, CHARS } from "../chars/models/parts.js";
import type { Character } from "../chars/character.js";
import type { ActorEntity } from "../chars/types.js";
import { PARTY, player } from "../registry/placement.js";
import { CUT } from "./cutaway.js";
import { TRAIL, trailAt } from "../registry/trail.js";
import { UI } from "../registry/ui.js";
import { SCENE } from "../registry/cutscene.js";
import { isMoving } from "../dialog/movers.js";

export function updateNPCs(dt: number, _t: number) {
  for (const c of CHARS) {
    if (PARTY.includes(c as Character)) continue;
    steer(c, dt);
    chatter(c, dt);
  }
  for (const c of CHARS) {
    c.root.visible = charVisible(c);
    c.animate(dt);
  }
  for (const a of ANIMALS)
    a.root.visible =
      !a.hidden &&
      !a.gone &&
      (a.ug
        ? UG.ugShown
        : !UG.surfHidden &&
          !(CUT.enabled && a.b && CUT.b === a.b && a.f! > CUT.f));
}

/** Move one NPC by its mode. Talking wins over every mode; a scripted move (`isMoving`) wins over following and idling. */
function steer(c: ActorEntity, dt: number) {
  if (c.talking && !c.fixed && !isMoving(c)) faceTalker(c, dt);
  else if (c.mode === "patrol" && c.wp) patrol(c, c.wp, dt);
  else if (c.mode === "circle" && c.circle) circle(c, c.circle, dt);
  else if (c.mode === "follow" && !isMoving(c)) follow(c, dt);
  else if (!isMoving(c)) {
    c.face = dampA(c.face, c.home.face, 2, dt);
    c.speed = dampf(c.speed, 0, 8, dt);
  }
}

/** Stop and turn to the player, unless a scene is directing the faces. */
function faceTalker(c: ActorEntity, dt: number) {
  if (!SCENE.active)
    c.face = dampA(c.face, Math.atan2(player.x - c.x, player.z - c.z), 6, dt);
  c.speed = dampf(c.speed, 0, 10, dt);
}

/** Walk the waypoint loop, waiting a moment at each and giving way when the player blocks the path. */
function patrol(c: ActorEntity, wp: number[][], dt: number) {
  if (c.wait! > 0) {
    c.wait! -= dt;
    c.speed = dampf(c.speed, 0, 8, dt);
    return;
  }
  const [wx, wz] = wp[c.wpi!] ?? [];
  if (wx === undefined || wz === undefined) return;
  const dx = wx - c.x,
    dz = wz - c.z,
    d = Math.hypot(dx, dz);
  const blocked =
    Math.hypot(player.x - c.x, player.z - c.z) < 1.1 &&
    (player.x - c.x) * dx + (player.z - c.z) * dz > 0;
  if (d < 0.15) {
    c.wpi = (c.wpi! + 1) % wp.length;
    c.wait = rnd(1.0, 3.5);
  } else if (!blocked) {
    const s = 1.35;
    c.x += (dx / d) * s * dt;
    c.z += (dz / d) * s * dt;
    c.speed = dampf(c.speed, s, 8, dt);
    c.face = dampA(c.face, Math.atan2(dx, dz), 6, dt);
    c.y = groundAt(c.x, c.z, c.y + 0.3).h;
  } else c.speed = dampf(c.speed, 0, 8, dt);
}

/** Circle a point, pausing now and then to look at its centre. */
function circle(
  c: ActorEntity,
  k: NonNullable<ActorEntity["circle"]>,
  dt: number,
) {
  k.rest = (k.rest ?? rnd(8, 16)) - dt;
  if (k.rest! < 0) {
    k.pause = rnd(2, 4);
    k.rest = rnd(10, 20);
  }
  if (k.pause! > 0) {
    k.pause! -= dt;
    c.speed = dampf(c.speed, 0, 6, dt);
    c.face = dampA(c.face, Math.atan2(-c.x, -c.z), 4, dt);
    return;
  }
  k.a += (k.sp / k.r) * dt;
  c.x = k.x + Math.cos(k.a) * k.r;
  c.z = k.z + Math.sin(k.a) * k.r;
  c.y = 0.04;
  c.speed = dampf(c.speed, k.sp, 6, dt);
  c.face = dampA(c.face, Math.atan2(-Math.sin(k.a), Math.cos(k.a)), 10, dt);
}

/** Keep up with the player, faster the further behind; jump onto the trail when lost. */
function follow(c: ActorEntity, dt: number) {
  const dx = player.x - c.x,
    dz = player.z - c.z,
    d = Math.hypot(dx, dz);
  const near = c.followD ?? 3.2;
  if (d <= near) {
    c.speed = dampf(c.speed, 0, 8, dt);
    c.face = dampA(c.face, Math.atan2(dx, dz), 3, dt);
    return;
  }
  const s = clamp((d - near) * 2.5, 1.2, 6.5);
  moveChar(c, (dx / d) * s * dt, (dz / d) * s * dt, dt);
  c.speed = dampf(c.speed, s, 8, dt);
  c.face = dampA(c.face, Math.atan2(dx, dz), 8, dt);
  if (d > 22 || Math.abs(c.y - player.y) > 2.5) {
    const p = trailAt(Math.max(0, (TRAIL.at(-1)?.d ?? 0) - 4.5));
    if (p) {
      c.x = p.x;
      c.z = p.z;
      c.y = p.y;
      c.smoothY = c.y;
    }
  }
}

/** Now and then, an idle line in a bubble when the player is near enough to read it. */
function chatter(c: ActorEntity, dt: number) {
  if (!c.amb || c.talking || c.away || SCENE.active) return;
  c.ambT -= dt;
  if (c.ambT >= 0) return;
  c.ambT = rnd(9, 20);
  if (Math.hypot(player.x - c.x, player.z - c.z) < 11 && c.root.visible)
    UI.bubble(c, pick(c.amb), 2.6);
}

/** Away is hidden, the party always shows, and everyone else shows on the level the camera sees. */
function charVisible(c: ActorEntity): boolean {
  if (c.away) return false;
  if (PARTY.includes(c as Character)) return true;
  if (c.ug) return UG.ugShown;
  return (
    !UG.surfHidden && !(CUT.enabled && c.b && CUT.b === c.b && c.f > CUT.f)
  );
}
