// ---- NPCs --------------------------------------------------------------------------------------------
import { clamp, dampA, dampf, pick, rnd } from "../core/shared.js";
import { groundAt } from "../core/terrain/ground.js";
import { moveChar } from "../core/terrain/movement.js";
import { UG } from "../under/state.js";
import { ANIMALS, CHARS } from "../chars/models/parts.js";
import type { Character } from "../chars/character.js";
import { PARTY, player } from "../chars/population/placement.js";
import { CUT } from "./cutaway.js";
import { TRAIL, trailAt } from "./trail.js";
import { UI } from "../ui/compose.js";
import { SCENE } from "../dialog/scene.js";
import { isMoving } from "../dialog/movers.js";

export function updateNPCs(dt: number, t: number) {
  for (const c of CHARS) {
    if (PARTY.includes(c as Character)) continue;
    if (c.talking && !c.fixed && !isMoving(c)) {
      if (!SCENE.active)
        c.face = dampA(
          c.face,
          Math.atan2(player.x - c.x, player.z - c.z),
          6,
          dt,
        );
      c.speed = dampf(c.speed, 0, 10, dt);
    } else if (c.mode === "patrol" && c.wp) {
      if (c.wait! > 0) {
        c.wait! -= dt;
        c.speed = dampf(c.speed, 0, 8, dt);
      } else {
        const w = c.wp[c.wpi!],
          dx = w[0] - c.x,
          dz = w[1] - c.z,
          d = Math.hypot(dx, dz);
        const pb =
          Math.hypot(player.x - c.x, player.z - c.z) < 1.1 &&
          (player.x - c.x) * dx + (player.z - c.z) * dz > 0;
        if (d < 0.15) {
          c.wpi = (c.wpi! + 1) % c.wp.length;
          c.wait = rnd(1.0, 3.5);
        } else if (!pb) {
          const s = 1.35;
          c.x += (dx / d) * s * dt;
          c.z += (dz / d) * s * dt;
          c.speed = dampf(c.speed, s, 8, dt);
          c.face = dampA(c.face, Math.atan2(dx, dz), 6, dt);
          c.y = groundAt(c.x, c.z, c.y + 0.3).h;
        } else c.speed = dampf(c.speed, 0, 8, dt);
      }
    } else if (c.mode === "circle" && c.circle) {
      const k = c.circle;
      k.rest = (k.rest ?? rnd(8, 16)) - dt;
      if (k.rest! < 0) {
        k.pause = rnd(2, 4);
        k.rest = rnd(10, 20);
      }
      if (k.pause! > 0) {
        k.pause! -= dt;
        c.speed = dampf(c.speed, 0, 6, dt);
        c.face = dampA(c.face, Math.atan2(-c.x, -c.z), 4, dt);
      } else {
        k.a += (k.sp / k.r) * dt;
        c.x = k.x + Math.cos(k.a) * k.r;
        c.z = k.z + Math.sin(k.a) * k.r;
        c.y = 0.04;
        c.speed = dampf(c.speed, k.sp, 6, dt);
        c.face = dampA(
          c.face,
          Math.atan2(-Math.sin(k.a), Math.cos(k.a)),
          10,
          dt,
        );
      }
    } else if (c.mode === "follow" && !isMoving(c)) {
      const dx = player.x - c.x,
        dz = player.z - c.z,
        d = Math.hypot(dx, dz);
      if (d > (c.followD ?? 3.2)) {
        const s = clamp((d - (c.followD ?? 3.2)) * 2.5, 1.2, 6.5);
        moveChar(c, (dx / d) * s * dt, (dz / d) * s * dt, dt);
        c.speed = dampf(c.speed, s, 8, dt);
        c.face = dampA(c.face, Math.atan2(dx, dz), 8, dt);
        if (d > 22 || Math.abs(c.y - player.y) > 2.5) {
          const p = trailAt(Math.max(0, TRAIL[TRAIL.length - 1].d - 4.5));
          c.x = p.x;
          c.z = p.z;
          c.y = p.y;
          c.smoothY = c.y;
        }
      } else {
        c.speed = dampf(c.speed, 0, 8, dt);
        c.face = dampA(c.face, Math.atan2(dx, dz), 3, dt);
      }
    } else if (!isMoving(c)) {
      c.face = dampA(c.face, c.home.face, 2, dt);
      c.speed = dampf(c.speed, 0, 8, dt);
    }
    if (c.amb && !c.talking && !c.away && !SCENE.active) {
      c.ambT -= dt;
      if (c.ambT < 0) {
        c.ambT = rnd(9, 20);
        if (Math.hypot(player.x - c.x, player.z - c.z) < 11 && c.root.visible)
          UI.bubble(c, pick(c.amb), 2.6);
      }
    }
  }
  for (const c of CHARS) {
    let vis;
    if (c.away) vis = false;
    else if (PARTY.includes(c as Character)) vis = true;
    else if (c.ug) vis = UG.ugShown;
    else
      vis =
        !UG.surfHidden && !(CUT.enabled && c.b && CUT.b === c.b && c.f > CUT.f);
    c.root.visible = vis;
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
