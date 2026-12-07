// ---- companions --------------------------------------------------------------------------------
import { PI, R, clamp, dampA, dampf, rnd } from "../core/shared.js";
import { groundAt, pushOut } from "../core/terrain/ground.js";
import { moveChar } from "../core/terrain/movement.js";
import { UG } from "../under/state.js";
import type { Character } from "../chars/character.js";
import { PARTY, player } from "../registry/placement.js";
import { PS, _pc } from "./particles.js";
import { NIGHT, ORB } from "./lighting/light-pool.js";
import { CUT } from "./cutaway.js";
import { ugSnap } from "./underground.js";
import { CAM } from "../registry/cam.js";
import { INPUT } from "./input/state.js";
import { PV } from "./player.js";
import { TRAIL, trailAt, trailPush } from "../registry/trail.js";

export function teleportParty(
  x: number,
  z: number,
  face = PI,
  y: number | null = null,
) {
  player.x = x;
  player.z = z;
  player.y = y ?? groundAt(x, z, 60).h;
  player.vy = 0;
  player.smoothY = player.y;
  player.face = face;
  TRAIL.length = 0;
  trailPush(x, player.y, z);
  const bx = -Math.sin(face),
    bz = -Math.cos(face),
    sx = Math.cos(face),
    sz = -Math.sin(face);
  PARTY.slice(1).forEach((c, i) => {
    const s = i ? -1 : 1;
    const p = {
      x: x + sx * 0.9 * s + bx * (0.6 + i * 0.5),
      z: z + sz * 0.9 * s + bz * (0.6 + i * 0.5),
    };
    pushOut(p, c.r, player.y + 0.3, player.y + 1.5);
    const g = groundAt(p.x, p.z, player.y + 0.2);
    if (g.blocked || Math.abs(g.h - player.y) > 0.6) {
      p.x = x;
      p.z = z;
    }
    c.x = p.x;
    c.z = p.z;
    c.y = player.y;
    c.vy = 0;
    c.smoothY = c.y;
    c.face = face;
    c.vx = c.vz = 0;
    c.stuck = 0;
    c.tD = 0;
  });
  CAM.tgt.set(x, player.y + 1, z);
  INPUT.target = null;
  INPUT.goal = null;
  PV.vx = PV.vz = 0;
  ugSnap();
}
interface Steer {
  dx: number;
  dz: number;
  sp: number;
}
const trailGap = (p: { x: number; y: number; z: number }, c: Character) =>
  (p.x - c.x) ** 2 + (p.z - c.z) ** 2 + ((p.y - c.y) * 2) ** 2;

export function updateCompanions(dt: number) {
  const end = TRAIL.at(-1);
  if (!end) return;
  const total = end.d;
  for (const c of PARTY.slice(1)) {
    const bd = TRAIL[trailIndex(c, total)]!.d;
    c.tD = Math.max(c.tD, bd);
    const pd = Math.hypot(player.x - c.x, player.z - c.z);
    const steer = followTrail(c, bd, total, pd);
    giveWay(c, steer);
    walk(c, steer, dt);
    if (pd > 18 || c.stuck > 1.6 || Math.abs(c.y - player.y) > 2.5)
      catchUp(c, total);
    if (c.rig.orb) glowOrb(c, dt);
  }
}
// where along your trail this companion has got to. Progress only ever goes forward, so when you
// double back past them they don't flicker between the old stretch of trail and the new one
function trailIndex(c: Character, total: number): number {
  if (!(c.tD <= total)) c.tD = 0; // the trail was cleared (a teleport)
  const lo = Math.max(0, TRAIL.length - 160);
  let bi = -1,
    bd = Infinity;
  for (let i = TRAIL.length - 1; i >= lo; i--) {
    const p = TRAIL[i]!;
    if (p.d < c.tD - 0.6) break;
    const d = trailGap(p, c);
    if (d < bd) {
      bd = d;
      bi = i;
    }
  }
  if (bi < 0) bi = TRAIL.length - 1;
  // a later pass of the trail right beside them (you came back this way): skip ahead to it
  const bestD = TRAIL[bi]!.d;
  for (let i = TRAIL.length - 1; i > bi; i--) {
    const q = TRAIL[i]!;
    if (q.d <= bestD + 2.5) break;
    if (trailGap(q, c) < 1.44) return i;
  }
  return bi;
}
function followTrail(
  c: Character,
  bd: number,
  total: number,
  pd: number,
): Steer {
  const remaining = total - bd;
  const none = { dx: 0, dz: 0, sp: 0 };
  if (!(remaining > c.follow! + 0.25 && pd > 1.3)) return none;
  const tgt = trailAt(Math.min(bd + 1.3, total - c.follow! * 0.9));
  if (!tgt) return none;
  let dx = tgt.x - c.x,
    dz = tgt.z - c.z;
  const dl = Math.hypot(dx, dz) || 1;
  dx /= dl;
  dz /= dl;
  return { dx, dz, sp: clamp((remaining - c.follow!) * 2.4, 1.2, 7.2) };
}
// personal space: keep off you, and whoever walks further back steps aside for whoever walks in front
// (sideways, never forward: after you double back they swap places instead of shoving each other along)
function giveWay(c: Character, steer: Steer): void {
  for (const o of PARTY) {
    if (o === c || (o !== player && (o.follow ?? 0) > (c.follow ?? 0)))
      continue;
    const ox = c.x - o.x,
      oz = c.z - o.z,
      od = Math.hypot(ox, oz);
    if (od >= 0.85 || od < 1e-3) continue;
    let px = ox / od,
      pz = oz / od;
    if (o !== player) [px, pz] = sidestep(c, px, pz);
    steer.dx += px * 0.9;
    steer.dz += pz * 0.9;
    steer.sp = Math.max(steer.sp, 1.2);
  }
}
// drop the part of a push that points at the player, so the push only ever moves sideways
function sidestep(c: Character, px: number, pz: number): [number, number] {
  const tx = player.x - c.x,
    tz = player.z - c.z,
    tl = Math.hypot(tx, tz) || 1,
    f = (px * tx + pz * tz) / tl;
  if (!(f > 0)) return [px, pz];
  px -= (f * tx) / tl;
  pz -= (f * tz) / tl;
  const l = Math.hypot(px, pz);
  if (l < 0.25) return [-tz / tl, tx / tl];
  return [px / l, pz / l];
}
function walk(c: Character, { dx, dz, sp }: Steer, dt: number): void {
  c.vx = dampf(c.vx || 0, dx * sp, 9, dt);
  c.vz = dampf(c.vz || 0, dz * sp, 9, dt);
  const ox = c.x,
    oz = c.z;
  moveChar(c, c.vx * dt, c.vz * dt, dt);
  const moved = Math.hypot(c.x - ox, c.z - oz);
  c.speed = dampf(c.speed, moved / Math.max(dt, 1e-4), 12, dt);
  if (sp > 1.5 && moved < sp * dt * 0.15) c.stuck = (c.stuck || 0) + dt;
  else c.stuck = 0;
  if (Math.hypot(c.vx, c.vz) > 0.4)
    c.face = dampA(c.face, Math.atan2(c.vx, c.vz), 9, dt);
  else
    c.face = dampA(c.face, Math.atan2(player.x - c.x, player.z - c.z), 3, dt);
}
// too far behind, stuck or on another level: put them back on the trail
function catchUp(c: Character, total: number): void {
  const p = trailAt(Math.max(0, total - c.follow!));
  if (!p) return;
  c.x = p.x;
  c.z = p.z;
  c.y = p.y;
  c.vy = 0;
  c.smoothY = c.y;
  c.stuck = 0;
  c.tD = Math.max(0, total - c.follow!);
}
function glowOrb(c: Character, dt: number): void {
  c.rig.item!.updateWorldMatrix(true, false);
  const w = c.rig.orb!.clone().applyMatrix4(c.rig.item!.matrixWorld);
  ORB.e.p.copy(w);
  ORB.e.int = 0.6 + Math.max(NIGHT, UG.k) * 1.6;
  ORB.e.b = CUT.b;
  ORB.e.f = CUT.f;
  if (R() < dt * (2 + NIGHT * 6))
    PS.a.spawn(
      w.x,
      w.y,
      w.z,
      rnd(-0.2, 0.2),
      rnd(0.1, 0.4),
      rnd(-0.2, 0.2),
      rnd(0.6, 1.2),
      0.12,
      0.02,
      _pc.set(0x9ae8ff),
      1.0,
      0,
      { shape: 2 },
    );
}
