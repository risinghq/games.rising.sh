// ---- humanoid proportions ----------------------------------------------------------------------
import type { ActorLookFull } from "../types.js";

export const DEFAULT_HUMANOID_LOOK = {
  skin: 0xe0b08a,
  hair: 0x4a2e1e,
  hairStyle: "short",
  shirt: 0x6a4a3a,
  pants: 0x4a3a2e,
  boots: 0x3a2a1e,
  belt: 0x2a1e14,
  build: "normal",
};

// Per build: overall scale, body width, and how long the legs run.
interface HumanoidBuild {
  scale: number;
  width: number;
  legLength: number;
}

const NORMAL_BUILD: HumanoidBuild = { scale: 1, width: 1, legLength: 1 };
const HUMANOID_BUILDS: Record<string, HumanoidBuild> = {
  normal: NORMAL_BUILD,
  stout: { scale: 1, width: 1.18, legLength: 0.96 },
  slim: { scale: 1, width: 0.9, legLength: 1.04 },
  child: { scale: 0.66, width: 0.92, legLength: 0.95 },
  dwarf: { scale: 0.74, width: 1.32, legLength: 0.8 },
  tall: { scale: 1.08, width: 0.95, legLength: 1.06 },
};

const LEG_HEIGHT = 0.8;
const TORSO_HEIGHT = 0.6;
const TORSO_WIDTH = 0.4;
const TORSO_DEPTH = 0.25;
const ADULT_HEAD_RADIUS = 0.158;
const CHILD_HEAD_RADIUS = 0.18;
const ARM_LENGTH = 0.62;
const NECK_RISE = 0.06;
const SHOULDER_HEIGHT_FRACTION = 0.92;
const DWARF_TORSO_STRETCH = 1.1;
const DWARF_HEAD_STRETCH = 1.22;
const DWARF_ARM_SHRINK = 0.92;
// The pose code aims a look at the head with this much clearance above the skull.
const HEAD_CLEARANCE = 0.1;
const HEAD_TOP_FACTOR = 2.2;

export interface HumanoidProportions {
  scale: number;
  width: number;
  legH: number;
  thigh: number;
  torsoH: number;
  torsoW: number;
  torsoD: number;
  headR: number;
  headY: number;
  armLen: number;
  shoulderY: number;
  headTopY: number;
}

export function humanoidProportions(look: ActorLookFull): HumanoidProportions {
  const { scale, width, legLength } =
    HUMANOID_BUILDS[look.build] ?? NORMAL_BUILD;
  const isChild = look.build === "child";
  const isDwarf = look.build === "dwarf";
  const legH = LEG_HEIGHT * scale * legLength;
  const torsoH = TORSO_HEIGHT * scale * (isDwarf ? DWARF_TORSO_STRETCH : 1);
  const headR =
    (isChild ? CHILD_HEAD_RADIUS : ADULT_HEAD_RADIUS) *
    (isChild ? 1 : scale) *
    (isDwarf ? DWARF_HEAD_STRETCH : 1);
  return {
    scale,
    width,
    legH,
    thigh: legH * 0.5,
    torsoH,
    torsoW: TORSO_WIDTH * scale * width,
    torsoD: TORSO_DEPTH * scale * width,
    headR,
    headY: torsoH + NECK_RISE + headR,
    armLen: ARM_LENGTH * scale * (isDwarf ? DWARF_ARM_SHRINK : 1),
    shoulderY: torsoH * SHOULDER_HEIGHT_FRACTION,
    headTopY: legH + torsoH + HEAD_CLEARANCE + headR * HEAD_TOP_FACTOR,
  };
}
