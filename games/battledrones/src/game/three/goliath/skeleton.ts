import type { Vec3 } from "../builder";

/** Proportions, model units. */
export const GOLIATH_RIG = {
  /** Hip joints' height standing, half the hip width, thigh and shin lengths, the ankle above the sole. */
  hipY: 1.24,
  hipX: 0.36,
  thigh: 0.6,
  shin: 0.6,
  ankle: 0.14,
  /** The torso's pivot above the hips. */
  waist: 0.14,
  /** Ground covered per stride (two steps), the share of it a foot stays planted, and how high a foot lifts. */
  cycle: 1.3,
  stance: 0.62,
  lift: 0.17,
  /** Anchored, the body sinks this far on its hydraulics and the legs splay this far out (rad). */
  lower: 0.34,
  splay: 0.26,
  /** The mortar pods' rest pitch (rad, up). */
  podPitch: 0.55,
  /** For bars and labels. */
  height: 2.55,
};

/** The rig's joints, parents first. */
export const JOINTS = [
  "body",
  "pelvis",
  "thighL",
  "shinL",
  "footL",
  "thighR",
  "shinR",
  "footR",
  "spikeFL",
  "rodFL",
  "spikeFR",
  "rodFR",
  "spikeBL",
  "rodBL",
  "spikeBR",
  "rodBR",
  "torso",
  "head",
  "shoulderL",
  "cannonL",
  "shoulderR",
  "cannonR",
  "podL",
  "podR",
  "mgL",
  "mgR",
  "hopper",
  "lid",
  "boom",
  "jib",
  "hook",
] as const;
export type GoliathJoint = (typeof JOINTS)[number];

/** Each joint's parent and where it sits in the parent at rest. */
export const AT: Record<GoliathJoint, [GoliathJoint | null, Vec3]> = {
  body: [null, [0, 0, 0]],
  pelvis: ["body", [0, 1.24, 0]],
  thighL: ["pelvis", [-0.36, 0, 0]],
  shinL: ["thighL", [0, -0.6, 0]],
  footL: ["shinL", [0, -0.6, 0]],
  thighR: ["pelvis", [0.36, 0, 0]],
  shinR: ["thighR", [0, -0.6, 0]],
  footR: ["shinR", [0, -0.6, 0]],
  spikeFL: ["pelvis", [-0.56, -0.04, -0.2]],
  rodFL: ["spikeFL", [0, 0, 0]],
  spikeFR: ["pelvis", [0.56, -0.04, -0.2]],
  rodFR: ["spikeFR", [0, 0, 0]],
  spikeBL: ["pelvis", [-0.56, -0.04, 0.2]],
  rodBL: ["spikeBL", [0, 0, 0]],
  spikeBR: ["pelvis", [0.56, -0.04, 0.2]],
  rodBR: ["spikeBR", [0, 0, 0]],
  torso: ["pelvis", [0, 0.14, 0]],
  head: ["torso", [0, 0.7, -0.24]],
  shoulderL: ["torso", [-0.74, 0.6, 0.04]],
  cannonL: ["shoulderL", [-0.06, -0.36, 0]],
  shoulderR: ["torso", [0.74, 0.6, 0.04]],
  cannonR: ["shoulderR", [0.06, -0.36, 0]],
  podL: ["torso", [-0.44, 0.78, 0.26]],
  podR: ["torso", [0.44, 0.78, 0.26]],
  mgL: ["torso", [-0.36, 0.24, -0.34]],
  mgR: ["torso", [0.36, 0.24, -0.34]],
  hopper: ["torso", [0, 0.2, 0.46]],
  lid: ["hopper", [0, 0.4, 0.32]],
  boom: ["torso", [0.36, 0.64, 0.48]],
  jib: ["boom", [0, 0.9, 0]],
  hook: ["jib", [0, 0.6, 0]],
};

/** A part that kicks when its weapon fires. */
export type GoliathGun =
  | "cannonL"
  | "cannonR"
  | "podL"
  | "podR"
  | "mgL"
  | "mgR"
  | "eye";

export const GUNS: readonly GoliathGun[] = [
  "cannonL",
  "cannonR",
  "podL",
  "podR",
  "mgL",
  "mgR",
  "eye",
];

/** Muzzles and hook points in their joints' space. */
export const MUZZLE: Record<"laser" | "cannon" | "pod" | "mg", Vec3> = {
  laser: [0, 0.11, -0.27],
  cannon: [0, 0, -0.98],
  pod: [0, 0.17, -0.38],
  mg: [0, 0, -0.38],
};

/**
 * What a part is, for building the mech up in stages on the Gantry: its
 * legs, the pelvis, the torso's inner frame (girders and the reactor, hidden
 * inside the finished armour), the armour plates, the team panels, the arms
 * with their cannons, the mortar pods, the machine guns, the head with its
 * eye (lit or dark: two meshes, glow is baked), the spikes, hopper and crane.
 */
export type GoliathPart =
  | "legs"
  | "pelvis"
  | "frame"
  | "plates"
  | "panels"
  | "arms"
  | "pods"
  | "mg"
  | "head"
  | "eyeLit"
  | "eyeDark"
  | "eyeLove"
  | "spikes"
  | "hopper"
  | "crane";

/**
 * The half-built Goliath on a Gantry's cradle, stage by stage (render/goliath/gantry.ts):
 * Foundation (feet and legs), Frame (hips and the torso's skeleton), Armament
 * (plated, arm cannons and mortars mounted), Finishing (head on with its eye
 * still dark, team panels, guns, spikes, hopper and crane).
 */
export const GANTRY_STAGES: readonly (readonly GoliathPart[])[] = [
  ["legs"],
  ["legs", "pelvis", "frame"],
  ["legs", "pelvis", "frame", "plates", "arms", "pods"],
  [
    "legs",
    "pelvis",
    "frame",
    "plates",
    "panels",
    "arms",
    "pods",
    "mg",
    "head",
    "eyeDark",
    "spikes",
    "hopper",
    "crane",
  ],
];
