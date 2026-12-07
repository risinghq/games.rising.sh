// ---- player ----------------------------------------------------------------------------------
import { R, dampA, dampf } from "../core/shared.js";
import { STEP } from "../core/physics.js";
import type { CoreGroundHit } from "../core/terrain/ground.js";
import { groundAt, pushOut } from "../core/terrain/ground.js";
import { moveChar } from "../core/terrain/movement.js";
import { UG } from "../under/state.js";
import { player } from "../registry/placement.js";
import type { ActorPv } from "./particles.js";
import { trailPush } from "../registry/trail.js";
import { CUT } from "./cutaway.js";
import { CAM } from "../registry/cam.js";
import { INPUT, KEYS, marker } from "./input/state.js";
import { UI } from "../registry/ui.js";
import { G } from "../state.js";
import { DLG } from "../dialog/dialogue.js";
import { SCENE } from "../registry/cutscene.js";
import { isMoving } from "../dialog/movers.js";
import { COMBAT } from "../registry/combat.js";
import { AUDIO } from "../audio/audio.js";
import { EDITOR } from "../registry/editor.js";

export const PV: ActorPv = {
  vx: 0,
  vz: 0,
  stuck: 0,
  side: 1,
  sideT: 0,
  dashT: 0,
  dashDir: [0, 0],
  dashCd: 0,
  iframes: 0,
  stepD: 0,
};
const _fa = { x: 0, z: 0 },
  _fg: CoreGroundHit = {
    h: 0,
    blocked: false,
    water: false,
    surf: null,
    under: false,
  };
function freeAhead(dx: number, dz: number, dist: number) {
  for (const k of [0.5, 1]) {
    const d = dist * k,
      px = player.x + dx * d,
      pz = player.z + dz * d;
    _fa.x = px;
    _fa.z = pz;
    pushOut(_fa, player.r, player.y + 0.3, player.y + 1.55);
    if (Math.hypot(_fa.x - px, _fa.z - pz) > 0.06) return false;
    groundAt(px, pz, player.y + d, _fg); // look a little higher so a stair ahead counts as a way on
    if (_fg.blocked || _fg.water || _fg.h > player.y + STEP + d) return false;
    if (!_fg.surf && !_fg.under && _fg.h - player.y > d * 0.95 + 0.02)
      return false;
  }
  return true;
}
/** Where the player wants to go: a unit direction and a speed. */
interface Wish {
  dx: number;
  dz: number;
  sp: number;
}

function clearTarget(): void {
  INPUT.target = null;
  INPUT.goal = null;
}

/** Keyboard and stick input, clamped to the unit circle. */
function readMove(): { ix: number; iy: number; len: number } {
  let ix = 0,
    iy = 0;
  if (KEYS.has("KeyW") || KEYS.has("ArrowUp")) iy += 1;
  if (KEYS.has("KeyS") || KEYS.has("ArrowDown")) iy -= 1;
  if (KEYS.has("KeyA") || KEYS.has("ArrowLeft")) ix -= 1;
  if (KEYS.has("KeyD") || KEYS.has("ArrowRight")) ix += 1;
  ix += INPUT.jx;
  iy += INPUT.jy;
  const len = Math.hypot(ix, iy);
  return len > 1 ? { ix: ix / len, iy: iy / len, len: 1 } : { ix, iy, len };
}

/** Steer around furniture and corners: try wider and wider whiskers until one is free. */
function whiskerSteer(wish: Wish): void {
  PV.side = PV.sideT > 0 ? PV.side : R() < 0.5 ? 1 : -1;
  for (const a of [0.5, 1.0, 1.5, -0.5, -1.0, -1.5]) {
    const ang = a * PV.side,
      c = Math.cos(ang),
      sn = Math.sin(ang);
    const ex = wish.dx * c - wish.dz * sn,
      ez = wish.dx * sn + wish.dz * c;
    if (freeAhead(ex, ez, 0.75)) {
      wish.dx = ex;
      wish.dz = ez;
      PV.sideT = 0.8;
      return;
    }
  }
}

/** Walk to a tapped point or goal; arriving runs the goal's action. */
function walkToTarget(target: { x: number; z: number }, wish: Wish): void {
  const tx = target.x - player.x,
    tz = target.z - player.z,
    d = Math.hypot(tx, tz);
  const g = INPUT.goal,
    stopAt = g ? Math.min(1.6, g.reach - 0.3) : 0.2;
  if (d < stopAt) {
    clearTarget();
    g?.act();
    return;
  }
  wish.dx = tx / d;
  wish.dz = tz / d;
  if (!freeAhead(wish.dx, wish.dz, Math.min(0.75, d))) whiskerSteer(wish);
  if (d < 1.2 && !INPUT.goal) wish.sp *= 0.6;
}

const NO_MOVE = { ix: 0, iy: 0, len: 0 };

/** Held keys win over a tapped target. */
function chooseWish(locked: boolean): Wish {
  const { ix, iy, len } = locked || CAM.intro ? NO_MOVE : readMove();
  const wish: Wish = {
    dx: 0,
    dz: 0,
    sp:
      (KEYS.has("ShiftLeft") || KEYS.has("ShiftRight") ? 6.4 : 4.2) *
      (G.carry ? 0.85 : 1),
  };
  if (len > 0.05) {
    clearTarget();
    wish.dx = Math.cos(CAM.yaw) * ix - Math.sin(CAM.yaw) * iy;
    wish.dz = -Math.sin(CAM.yaw) * ix - Math.cos(CAM.yaw) * iy;
    wish.sp *= len;
  } else if (INPUT.target) walkToTarget(INPUT.target, wish);
  return wish;
}

/** A dash overrides walking; otherwise velocity eases toward the wish. */
function applyVelocity(wish: Wish, dt: number): void {
  if (PV.dashT > 0) {
    PV.dashT -= dt;
    PV.vx = PV.dashDir[0] * 13;
    PV.vz = PV.dashDir[1] * 13;
    return;
  }
  PV.vx = dampf(PV.vx, wish.dx * wish.sp, 12, dt);
  PV.vz = dampf(PV.vz, wish.dz * wish.sp, 12, dt);
}

/** A tapped target that makes no headway for a moment is dropped. */
function giveUpWhenStuck(moved: number, sp: number, dt: number): void {
  if (!INPUT.target) return;
  PV.stuck = moved < dt * sp * 0.2 ? PV.stuck + dt : 0;
  if (PV.stuck <= 0.9) return;
  clearTarget();
  PV.stuck = 0;
}

/** Face the way it moves, or the one it talks to. */
function faceTowards(dt: number): void {
  if (Math.hypot(PV.vx, PV.vz) > 0.3) {
    player.face = dampA(player.face, Math.atan2(PV.vx, PV.vz), 12, dt);
    return;
  }
  const c = DLG.c;
  if (DLG.active && c && c.root && c !== player && !isMoving(player))
    player.face = dampA(
      player.face,
      Math.atan2(c.x - player.x, c.z - player.z),
      8,
      dt,
    );
}

function footsteps(moved: number): void {
  if (moved <= 0.01 || player.speed <= 1) return;
  PV.stepD = (PV.stepD || 0) + moved;
  if (PV.stepD <= (player.speed > 5 ? 0.95 : 0.8)) return;
  PV.stepD = 0;
  AUDIO.step?.(
    player.floorSurf ? (CUT.b || UG.zone ? "wood" : "stone") : "grass",
  );
}

function fadeMarker(dt: number): void {
  if (marker.material.opacity <= 0) return;
  marker.material.opacity = Math.max(
    0,
    marker.material.opacity - dt * (INPUT.target ? 0.6 : 2.5),
  );
  marker.scale.setScalar(Math.max(1, marker.scale.x - dt * 1.2));
}

export function updatePlayer(dt: number) {
  const locked =
    DLG.active || SCENE.active || COMBAT.down || UI.paused || EDITOR.active;
  PV.dashCd = Math.max(0, (PV.dashCd || 0) - dt);
  PV.iframes = Math.max(0, (PV.iframes || 0) - dt);
  if (locked) clearTarget();
  const wish = chooseWish(locked);
  PV.sideT = (PV.sideT || 0) - dt;
  const dl = Math.hypot(wish.dx, wish.dz);
  if (dl > 1e-4) {
    wish.dx /= dl;
    wish.dz /= dl;
  }
  if (locked) wish.sp = 0;
  applyVelocity(wish, dt);
  const ox = player.x,
    oz = player.z;
  moveChar(player, PV.vx * dt, PV.vz * dt, dt);
  const moved = Math.hypot(player.x - ox, player.z - oz);
  player.speed = dampf(player.speed, moved / Math.max(dt, 1e-4), 14, dt);
  giveUpWhenStuck(moved, wish.sp, dt);
  faceTowards(dt);
  footsteps(moved);
  trailPush(player.x, player.y, player.z);
  fadeMarker(dt);
}
