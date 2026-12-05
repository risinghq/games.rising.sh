import type { Vec3 } from "../builder";

export type BotKind = "trooper" | "rocket-squad" | "sniper";

/** A robot's joints, one bone each, in this order. */
export const J = {
  root: 0,
  hips: 1,
  torso: 2,
  head: 3,
  armL: 4,
  armR: 5,
  gun: 6,
  thighL: 7,
  shinL: 8,
  thighR: 9,
  shinR: 10,
} as const;
export const INFANTRY_JOINTS = 11;

/** An upper-body pose (radians; arms swing forward on +x and across the body toward the other arm on ±z). */
interface Upper {
  armL: [number, number];
  armR: [number, number];
  /** Gun bone: pitch (+ up), yaw, roll (+ toward the robot's left); applied roll last. */
  gun: Vec3;
  /** …and where it sits in its parent (the right hand or the torso). */
  gunAt: Vec3;
  /** Torso pitch (+ leans back). */
  torso: number;
}

export interface Spec {
  /** Robots in the squad and their formation slots (x, z; -z is ahead). */
  n: number;
  /** Robots are drawn this much bigger than modelled (readability at phone zoom); slots are not scaled. */
  size: number;
  slots: [number, number][];
  /** Robots in the order they fall as the squad's HP drops (the leader last). */
  falls: number[];
  /** Hip joint height, half the hip width, thigh and shin lengths. */
  hipY: number;
  hipX: number;
  thigh: number;
  shin: number;
  /** Waist (the torso's pivot) above the hips; shoulders and neck above the waist; arm length. */
  waist: number;
  shX: number;
  shY: number;
  neck: number;
  arm: number;
  /** The gun rides the right hand (a rifle) or the torso (a shoulder launcher, a long rifle at port arms). */
  gunOnHand: boolean;
  /** Muzzle, in gun space. */
  muzzle: Vec3;
  carry: Upper;
  aim: Upper;
  /**
   * Run: arm swing (left, right), forward lean, extra crouch (a stalk), the
   * fraction of a stride each foot spends planted, and how high a foot lifts
   * in its swing.
   */
  swing: [number, number];
  lean: number;
  crouch: number;
  stance: number;
  lift: number;
  /** Ground covered per stride (two steps), in the robot's own units: the cadence follows the ground speed. */
  cycle: number;
  /** Legs while firing at a standstill: thigh L, shin L, thigh R, shin R, and the hip drop. */
  brace: [number, number, number, number, number];
  /** Seated (riding a Condor): arms, gun pitch relative to its parent. */
  seatArms: number;
  seatGun: Vec3;
}

export const SPECS: Record<BotKind, Spec> = {
  trooper: {
    n: 5,
    size: 1.42,
    slots: [
      [0, -0.25],
      [-0.25, -0.04],
      [0.25, -0.06],
      [-0.15, 0.23],
      [0.14, 0.24],
    ],
    falls: [4, 1, 3, 2, 0],
    hipY: 0.145,
    hipX: 0.026,
    thigh: 0.062,
    shin: 0.06,
    waist: 0.022,
    shX: 0.066,
    shY: 0.068,
    neck: 0.09,
    arm: 0.1,
    gunOnHand: true,
    muzzle: [0, 0.016, -0.14],
    carry: {
      armL: [0.05, 0.08],
      armR: [0.25, -0.12],
      gun: [-0.85, 0, 0],
      gunAt: [0, -0.1, 0],
      torso: 0,
    },
    aim: {
      armL: [1.32, 0.62],
      armR: [1.42, -0.32],
      gun: [-1.42, 0, 0],
      gunAt: [0, -0.1, 0],
      torso: -0.04,
    },
    swing: [0.62, 0.3],
    lean: -0.16,
    crouch: 0,
    stance: 0.34,
    lift: 0.032,
    cycle: 0.4,
    brace: [0.32, -0.4, -0.24, -0.2, 0.012],
    seatArms: 0.8,
    seatGun: [0.5, 0, 0],
  },
  "rocket-squad": {
    n: 3,
    size: 1.4,
    slots: [
      [0, -0.2],
      [-0.22, 0.11],
      [0.21, 0.13],
    ],
    falls: [2, 1, 0],
    hipY: 0.14,
    hipX: 0.034,
    thigh: 0.058,
    shin: 0.058,
    waist: 0.022,
    shX: 0.082,
    shY: 0.068,
    neck: 0.088,
    arm: 0.096,
    gunOnHand: false,
    muzzle: [0, 0, -0.17],
    carry: {
      armL: [0.05, 0.1],
      armR: [1.45, -0.06],
      gun: [0.16, 0, 0],
      gunAt: [0.078, 0.112, 0.012],
      torso: 0,
    },
    aim: {
      armL: [1.25, 0.55],
      armR: [1.5, -0.06],
      gun: [0.06, 0, 0],
      gunAt: [0.078, 0.112, 0.012],
      torso: 0.03,
    },
    swing: [0.55, 0.06],
    lean: -0.1,
    crouch: 0.004,
    stance: 0.38,
    lift: 0.026,
    cycle: 0.36,
    brace: [0.4, -0.45, -0.32, -0.22, 0.016],
    seatArms: 0.7,
    seatGun: [0.3, 0, 0],
  },
  sniper: {
    n: 2,
    size: 1.45,
    slots: [
      [-0.11, -0.05],
      [0.12, 0.09],
    ],
    falls: [1, 0],
    hipY: 0.158,
    hipX: 0.022,
    thigh: 0.07,
    shin: 0.066,
    waist: 0.02,
    shX: 0.056,
    shY: 0.07,
    neck: 0.092,
    arm: 0.108,
    gunOnHand: false,
    muzzle: [0, 0.006, -0.27],
    carry: {
      armL: [0.95, 0.55],
      armR: [0.45, -0.12],
      gun: [-0.38, 0.22, 0],
      gunAt: [0.034, 0.028, -0.045],
      torso: 0,
    },
    aim: {
      armL: [1.45, 0.5],
      armR: [1.3, -0.25],
      gun: [0, 0, 0],
      gunAt: [0.03, 0.068, -0.042],
      torso: -0.05,
    },
    // (a low, stalking lope)
    swing: [0.12, 0.12],
    lean: -0.22,
    crouch: 0.018,
    stance: 0.36,
    lift: 0.028,
    cycle: 0.42,
    // the marksman drops to one knee to take a shot
    brace: [1.15, -1.2, 0.2, -1.75, 0.055],
    seatArms: 0.85,
    seatGun: [1.35, 0, 0],
  },
};

/** Where a joint sits in its parent, at rest. */
export function restAt(s: Spec, j: number): Vec3 {
  switch (j) {
    case J.hips:
      return [0, s.hipY, 0];
    case J.torso:
      return [0, s.waist, 0];
    case J.head:
      return [0, s.neck, 0];
    case J.armL:
      return [-s.shX, s.shY, 0];
    case J.armR:
      return [s.shX, s.shY, 0];
    case J.gun:
      return s.carry.gunAt;
    case J.thighL:
      return [-s.hipX, 0, 0];
    case J.thighR:
      return [s.hipX, 0, 0];
    case J.shinL:
    case J.shinR:
      return [0, -s.thigh, 0];
    default:
      return [0, 0, 0];
  }
}

export function parentOf(s: Spec, j: number): number {
  switch (j) {
    case J.hips:
      return J.root;
    case J.torso:
      return J.hips;
    case J.head:
    case J.armL:
    case J.armR:
      return J.torso;
    case J.gun:
      return s.gunOnHand ? J.armR : J.torso;
    case J.thighL:
    case J.thighR:
      return J.hips;
    case J.shinL:
      return J.thighL;
    case J.shinR:
      return J.thighR;
    default:
      return -1;
  }
}
