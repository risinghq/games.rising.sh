// ---- player ----------------------------------------------------------------------------------
import { R, dampA, dampf, lerp } from '../core/shared.js';
import { STEP } from '../core/physics.js';
import { CoreGroundHit, groundAt, pushOut } from '../core/terrain/ground.js';
import { moveChar } from '../core/terrain/movement.js';
import { UG } from '../under/state.js';
import { player } from '../chars/population/placement.js';
import { ActorPv, ActorTrailPt } from './particles.js';
import { CUT } from './cutaway.js';
import { CAM } from './camera.js';
import { INPUT, KEYS, marker } from './input/state.js';
import { UI } from '../ui/compose.js';
import { G } from '../state.js';
import { DLG } from '../dialog/dialogue.js';
import { SCENE } from '../dialog/cutscene.js';
import { isMoving } from '../dialog/movers.js';
import { COMBAT } from '../combat/enemy-core/state_stats.js';
import { AUDIO } from '../audio/audio.js';
import { EDITOR } from '../editor/api.js';

export const TRAIL: ActorTrailPt[] = [];
export function trailPush(x: number, y: number, z: number) {
  const last = TRAIL[TRAIL.length - 1];
  if (last) { const d = Math.hypot(x - last.x, z - last.z, (y - last.y) * 0.6); if (d < 0.22) return; TRAIL.push({ x, y, z, d: last.d + d }); }
  else TRAIL.push({ x, y, z, d: 0 });
  if (TRAIL.length > 260) TRAIL.splice(0, TRAIL.length - 260);
}
export function trailAt(dist: number) {
  for (let i = TRAIL.length - 1; i > 0; i--) {
    const a = TRAIL[i - 1], b = TRAIL[i];
    if (a.d <= dist) { const t = (dist - a.d) / Math.max(1e-5, b.d - a.d); return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) }; }
  }
  return TRAIL[0];
}
export const PV: ActorPv = { vx: 0, vz: 0, stuck: 0, side: 1, sideT: 0, dashT: 0, dashDir: [0, 0], dashCd: 0, iframes: 0, stepD: 0 };
const _fa = { x: 0, z: 0 }, _fg: CoreGroundHit = { h: 0, blocked: false, water: false, surf: null, under: false };
function freeAhead(dx: number, dz: number, dist: number) {
  for (const k of [0.5, 1]) {
    const d = dist * k, px = player.x + dx * d, pz = player.z + dz * d;
    _fa.x = px; _fa.z = pz;
    pushOut(_fa, player.r, player.y + 0.3, player.y + 1.55);
    if (Math.hypot(_fa.x - px, _fa.z - pz) > 0.06) return false;
    groundAt(px, pz, player.y + d, _fg);   // look a little higher so a stair ahead counts as a way on
    if (_fg.blocked || _fg.water || _fg.h > player.y + STEP + d) return false;
    if (!_fg.surf && !_fg.under && _fg.h - player.y > d * 0.95 + 0.02) return false;
  }
  return true;
}
export function updatePlayer(dt: number) {
  let ix = 0, iy = 0;
  const locked = DLG.active || SCENE.active || COMBAT.down || UI.paused || EDITOR.active;
  PV.dashCd = Math.max(0, (PV.dashCd || 0) - dt); PV.iframes = Math.max(0, (PV.iframes || 0) - dt);
  if (locked) { INPUT.target = null; INPUT.goal = null; }
  if (!CAM.intro && !locked) {
    if (KEYS.has('KeyW') || KEYS.has('ArrowUp')) iy += 1;
    if (KEYS.has('KeyS') || KEYS.has('ArrowDown')) iy -= 1;
    if (KEYS.has('KeyA') || KEYS.has('ArrowLeft')) ix -= 1;
    if (KEYS.has('KeyD') || KEYS.has('ArrowRight')) ix += 1;
    ix += INPUT.jx; iy += INPUT.jy;
  }
  let len = Math.hypot(ix, iy);
  if (len > 1) { ix /= len; iy /= len; len = 1; }
  const fwx = -Math.sin(CAM.yaw), fwz = -Math.cos(CAM.yaw), rtx = Math.cos(CAM.yaw), rtz = -Math.sin(CAM.yaw);
  let dx = 0, dz = 0, sp = (KEYS.has('ShiftLeft') || KEYS.has('ShiftRight') ? 6.4 : 4.2) * (G.carry ? 0.85 : 1);
  if (len > 0.05) {
    INPUT.target = null; INPUT.goal = null;
    dx = rtx * ix + fwx * iy; dz = rtz * ix + fwz * iy;
    sp *= len;
  } else if (INPUT.target) {
    const tx = INPUT.target.x - player.x, tz = INPUT.target.z - player.z, d = Math.hypot(tx, tz);
    const g = INPUT.goal, stopAt = g ? Math.min(1.6, g.reach - 0.3) : 0.2;
    if (d < stopAt) { INPUT.target = null; INPUT.goal = null; if (g) g.act(); }
    else {
      dx = tx / d; dz = tz / d;
      // whisker steering around furniture and corners
      if (!freeAhead(dx, dz, Math.min(0.75, d))) {
        PV.side = PV.sideT > 0 ? PV.side : (R() < 0.5 ? 1 : -1);
        for (const a of [0.5, 1.0, 1.5, -0.5, -1.0, -1.5]) {
          const ang = a * PV.side, c = Math.cos(ang), sn = Math.sin(ang);
          const ex = dx * c - dz * sn, ez = dx * sn + dz * c;
          if (freeAhead(ex, ez, 0.75)) { dx = ex; dz = ez; PV.sideT = 0.8; break; }
        }
      }
      if (d < 1.2 && !INPUT.goal) sp *= 0.6;
    }
  }
  PV.sideT = (PV.sideT || 0) - dt;
  const dl = Math.hypot(dx, dz);
  if (dl > 1e-4) { dx /= dl; dz /= dl; }
  if (locked) sp = 0;
  if (PV.dashT > 0) { PV.dashT -= dt; PV.vx = PV.dashDir[0] * 13; PV.vz = PV.dashDir[1] * 13; }
  else { PV.vx = dampf(PV.vx, dx * sp, 12, dt); PV.vz = dampf(PV.vz, dz * sp, 12, dt); }
  const ox = player.x, oz = player.z;
  moveChar(player, PV.vx * dt, PV.vz * dt, dt);
  const moved = Math.hypot(player.x - ox, player.z - oz);
  player.speed = dampf(player.speed, moved / Math.max(dt, 1e-4), 14, dt);
  if (INPUT.target) { if (moved < dt * sp * 0.2) PV.stuck += dt; else PV.stuck = 0; if (PV.stuck > 0.9) { INPUT.target = null; INPUT.goal = null; PV.stuck = 0; } }
  if (Math.hypot(PV.vx, PV.vz) > 0.3) player.face = dampA(player.face, Math.atan2(PV.vx, PV.vz), 12, dt);
  else if (DLG.active && DLG.c && DLG.c.root && DLG.c !== player && !isMoving(player)) player.face = dampA(player.face, Math.atan2(DLG.c.x - player.x, DLG.c.z - player.z), 8, dt);
  if (moved > 0.01 && player.speed > 1) { PV.stepD = (PV.stepD || 0) + moved; if (PV.stepD > (player.speed > 5 ? 0.95 : 0.8)) { PV.stepD = 0; AUDIO.step?.(player.floorSurf ? (CUT.b || UG.zone ? 'wood' : 'stone') : 'grass'); } }
  trailPush(player.x, player.y, player.z);
  if (marker.material.opacity > 0) { marker.material.opacity = Math.max(0, marker.material.opacity - dt * (INPUT.target ? 0.6 : 2.5)); marker.scale.setScalar(Math.max(1, marker.scale.x - dt * 1.2)); }
}
