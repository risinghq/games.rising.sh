import * as THREE from "three";
import { gait } from "./gait";
import { lerp } from "../../../core/ease";
import { J, type Spec } from "./spec";
import type { Bot, RigState } from "./types";

/** Topple, lie, sink (ms). */
const FALL_MS = 360;
const LIE_MS = 1400;
const SINK_MS = 1300;

const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler(0, 0, 0, "ZYX");

/** Every angle (rad) and offset a robot's bones are set from in one frame. */
export interface Pose {
  hipsY: number;
  thL: number;
  shL: number;
  thR: number;
  shR: number;
  aLx: number;
  aLz: number;
  aRx: number;
  aRz: number;
  gx: number;
  gy: number;
  gz: number;
  torsoX: number;
  torsoY: number;
  torsoZ: number;
  headX: number;
  headY: number;
  /** The whole robot's lean while it topples, and how far it has sunk. */
  rootX: number;
  rootZ: number;
  sink: number;
  scale: number;
  /** 1 standing still with the weapon down, 0 moving or aiming. */
  idle: number;
}

/** Moving on its feet: the run cycle, the carry swinging with the stride, blending to the aim. */
export function walkPose(
  s: Spec,
  bot: Bot,
  move: number,
  time: number,
  st: RigState,
): Pose {
  const m = bot.seat ? 0 : move;
  const a = bot.aim;
  // (1 with the left foot out in front, -1 the right: the arms and shoulders swing against the legs)
  const sa = Math.cos(bot.phase);
  const legs = gait(s, bot, m, time);
  const idle = (1 - m) * (1 - a);
  const C = s.carry;
  const A = s.aim;
  const torsoX =
    lerp(C.torso, A.torso, a) + s.lean * m * (1 - a * 0.5) + bot.recoil * 0.1;
  const torsoY = 0.14 * sa * m;
  return {
    ...legs,
    aLx: lerp(C.armL[0], A.armL[0], a) - s.swing[0] * sa * m * (1 - a),
    aLz: lerp(C.armL[1], A.armL[1], a),
    aRx: lerp(C.armR[0], A.armR[0], a) + s.swing[1] * sa * m * (1 - a),
    aRz: lerp(C.armR[1], A.armR[1], a),
    gx: lerp(C.gun[0], A.gun[0] + st.pitch, a),
    gy: lerp(C.gun[1], A.gun[1], a),
    gz: lerp(C.gun[2], A.gun[2], a),
    torsoX,
    torsoY,
    torsoZ: idle * 0.035 * Math.sin(time / 1100 + bot.seed * 5),
    headX: -torsoX * 0.6,
    headY: bot.look - torsoY,
    rootX: 0,
    rootZ: 0,
    sink: 0,
    scale: bot.scale,
    idle,
  };
}

/** How far a rider has stood up off the bench (0 seated, 1 stood), each a little apart. */
export function riseOf(bot: Bot, ready: number): number {
  return bot.seat ? ready * (0.75 + bot.seed * 0.25) : 0;
}

/**
 * Riding: sat on the bench, hands on knees, weapon upright, looking about; or
 * stood up facing the ramp, weapon ready, as it opens for the drop.
 */
export function seatedPose(
  p: Pose,
  s: Spec,
  bot: Bot,
  up: number,
  time: number,
): void {
  const C = s.carry;
  const sit = 1 - up;
  p.thL = p.thR = 1.5 * sit;
  p.shL = p.shR = -1.5 * sit;
  p.hipsY = lerp(s.hipY - s.thigh + 0.004, s.hipY, up);
  p.aLx = lerp(s.seatArms, C.armL[0], up);
  p.aRx = lerp(s.seatArms, C.armR[0], up);
  p.aLz = lerp(0.15, C.armL[1], up);
  p.aRz = lerp(-0.15, C.armR[1], up);
  p.gx = lerp(s.seatGun[0], C.gun[0], up);
  p.gy = lerp(s.seatGun[1], C.gun[1], up);
  p.gz = lerp(s.seatGun[2], C.gun[2], up);
  p.torsoX = (0.04 + 0.02 * Math.sin(time / 900 + bot.seed * 4)) * sit;
  p.torsoY = 0;
  p.torsoZ = 0;
}

/**
 * Shot down: it topples over, crumpling, lies a moment, then sinks away.
 * `onLand` fires once as it hits the ground. Returns true when it has sunk out of sight.
 */
export function fallPose(
  p: Pose,
  s: Spec,
  bot: Bot,
  dt: number,
  onLand: () => void,
): boolean {
  bot.fallT += dt;
  const ft = Math.max(0, bot.fallT);
  const k = Math.min(1, ft / FALL_MS);
  const e = k * k;
  p.rootX = bot.fallX * 1.45 * e;
  p.rootZ = bot.fallZ * 1.45 * e;
  p.thL = lerp(p.thL, 0.7, k);
  p.thR = lerp(p.thR, 0.3, k);
  p.shL = lerp(p.shL, -1.1, k);
  p.shR = lerp(p.shR, -0.7, k);
  p.aLx = lerp(p.aLx, bot.fallX >= 0 ? 2.3 : -0.4, k);
  p.aRx = lerp(p.aRx, bot.fallX >= 0 ? 1.9 : 0.2, k);
  p.aLz = lerp(p.aLz, -0.5, k);
  p.aRz = lerp(p.aRz, 0.6, k);
  p.gx = lerp(p.gx, -0.9, k);
  p.headX = lerp(p.headX, 0.5, k);
  p.hipsY = lerp(p.hipsY, s.hipY * 0.85, k);
  if (k >= 1 && !bot.landed) {
    bot.landed = true;
    onLand();
  }
  const sinking = Math.min(1, Math.max(0, (ft - LIE_MS) / SINK_MS));
  p.scale *= 1 - sinking * 0.85;
  p.sink = -sinking * 0.08;
  return sinking >= 1;
}

/** Mid-air on a drop or a hop: legs tucked, arms out. */
export function airbornePose(p: Pose, away: boolean): void {
  const tuck = away ? 0.6 : 1;
  p.thL = p.thR = 0.9 * tuck;
  p.shL = p.shR = -1.3 * tuck;
  p.aLz = 0.7;
  p.aRz = -0.7;
  p.aLx = p.aRx = 0.5;
}

/** Set a robot's bones from its pose. */
export function writeBones(bot: Bot, p: Pose, s: Spec): void {
  const B = bot.b;
  const C = s.carry;
  const A = s.aim;
  B[J.hips]!.position.y = p.hipsY;
  B[J.thighL]!.rotation.set(p.thL, 0, 0);
  B[J.thighR]!.rotation.set(p.thR, 0, 0);
  B[J.shinL]!.rotation.set(p.shL, 0, 0);
  B[J.shinR]!.rotation.set(p.shR, 0, 0);
  B[J.torso]!.rotation.set(p.torsoX, p.torsoY, p.torsoZ);
  B[J.head]!.rotation.set(p.headX, p.headY, 0);
  B[J.armL]!.rotation.set(p.aLx, 0, p.aLz);
  B[J.armR]!.rotation.set(p.aRx, 0, p.aRz);
  const g = B[J.gun]!;
  g.rotation.set(p.gx, p.gy, p.gz);
  const at0 = C.gunAt;
  const at1 = bot.seat ? C.gunAt : A.gunAt;
  g.position.set(
    lerp(at0[0], at1[0], bot.aim),
    lerp(at0[1], at1[1], bot.aim),
    lerp(at0[2], at1[2], bot.aim),
  );
  if (bot.recoil > 0) {
    // the kick drives the weapon straight back along its own axis
    tmpE.set(p.gx, p.gy, p.gz, "ZYX");
    g.position.add(
      tmpV
        .set(0, 0, bot.recoil * 0.018)
        .applyQuaternion(tmpQ.setFromEuler(tmpE)),
    );
  }
}
