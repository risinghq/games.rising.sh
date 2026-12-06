// ---- humanoid hats ------------------------------------------------------------------------------
// Offsets are fractions of the head radius.
import { PI } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { ball, box, cyl, sph } from "../../core/geometry/primitives.js";
import { MET } from "../../props/context.js";
import type { ActorLookFull } from "../types.js";
import { cone } from "./parts.js";
import type { HumanoidProportions } from "./proportions.js";

const DEFAULT_HAT_COLOR = 0x3a2a5a;
const CHEF_WHITE = 0xf4f0e8;
const STRAW_COLOR = 0xd8b65a;
const STRAW_BAND_COLOR = 0x8a3a2a;
const HELMET_HORN_COLOR = 0xe8dcc0;

const HAT_BRIM_THICKNESS = 0.03;

const WIZARD_HAT = {
  brimY: 0.45,
  brimRadius: 1.9,
  brimSegments: 14,
  coneRadius: 1.05,
  coneHeight: 3.6,
  coneSegments: 9,
  coneTilt: -0.18,
  starY: 1.6,
  starZ: -0.1,
  starRadius: 0.18,
};

const HOOD_HAT = {
  y: -0.95,
  z: -0.08,
  radius: 1.22,
  stretchY: 1.15,
  tipY: 0.1,
  tipZ: -1.05,
  tipRadius: 0.5,
  tipLength: 1.2,
  tipSegments: 6,
  tipTilt: -2.3,
};

const CAP_HAT = {
  y: 0.3,
  z: -0.05,
  topRadius: 1.02,
  baseRadius: 1.06,
  height: 0.5,
  segments: 12,
  peakY: 0.32,
  peakZ: 0.95,
  peakWidth: 1.4,
  peakDepth: 0.7,
};

const CHEF_HAT = {
  bandY: 0.3,
  bandRadius: 1.02,
  bandHeight: 0.5,
  segments: 12,
  puffY: 1.1,
  puffRadius: 1.15,
  puffStretchY: 0.7,
};

const HELMET = {
  y: -0.4,
  radius: 1.18,
  stretchY: 0.95,
  noseGuardY: -0.6,
  noseGuardZ: 1.12,
  noseGuardWidth: 0.05,
  noseGuardHeight: 0.9,
  hornSpread: 1.05,
  hornY: 0.1,
  hornRadius: 0.22,
  hornLength: 0.9,
  hornSegments: 6,
  hornSplay: 0.9,
};

const KERCHIEF = { y: -0.88, z: -0.1, radius: 1.12 };

const STRAW_HAT = {
  y: 0.42,
  brimRadius: 2.3,
  brimSegments: 14,
  crownTopRadius: 0.9,
  crownBaseRadius: 1.05,
  crownHeight: 0.6,
  crownSegments: 12,
  bandY: 0.5,
  bandSize: 2.12,
  bandHeight: 0.12,
  bandTurn: PI / 4,
};

const VEIL = {
  y: -0.95,
  z: -0.12,
  radius: 1.2,
  stretchY: 1.2,
  dropY: -2.2,
  dropZ: -0.7,
  dropWidth: 2.3,
  dropHeight: 2.2,
  dropDepth: 0.6,
  bandY: 0.25,
  bandZ: 0.75,
  bandWidth: 2.1,
  bandHeight: 0.28,
  bandDepth: 0.3,
};

const SOFT_HEAD_SEGMENTS = { ws: 12, hs: 8 };

function drawWizardHat(color: number, headR: number, headY: number): void {
  const w = WIZARD_HAT;
  cyl(
    0,
    headY + headR * w.brimY,
    0,
    headR * w.brimRadius,
    headR * w.brimRadius,
    HAT_BRIM_THICKNESS,
    w.brimSegments,
    color,
    PAT.NOISE,
  );
  cone(
    0,
    headY + headR * w.brimY,
    0,
    headR * w.coneRadius,
    headR * w.coneHeight,
    w.coneSegments,
    color,
    PAT.NOISE,
    { rx: w.coneTilt },
  );
  sph(
    0,
    headY + headR * w.starY,
    headR * w.starZ,
    headR * w.starRadius,
    MET.gold,
    0,
    {
      det: 0,
      em: 1,
    },
  );
}

function drawHoodHat(color: number, headR: number, headY: number): void {
  const h = HOOD_HAT;
  ball(
    0,
    headY + headR * h.y,
    headR * h.z,
    headR * h.radius,
    color,
    PAT.NOISE,
    {
      sy: h.stretchY,
      ...SOFT_HEAD_SEGMENTS,
    },
  );
  cone(
    0,
    headY + headR * h.tipY,
    headR * h.tipZ,
    headR * h.tipRadius,
    headR * h.tipLength,
    h.tipSegments,
    color,
    PAT.NOISE,
    { rx: h.tipTilt },
  );
}

function drawCapHat(color: number, headR: number, headY: number): void {
  const c = CAP_HAT;
  cyl(
    0,
    headY + headR * c.y,
    headR * c.z,
    headR * c.topRadius,
    headR * c.baseRadius,
    headR * c.height,
    c.segments,
    color,
    PAT.NOISE,
  );
  box(
    0,
    headY + headR * c.peakY,
    headR * c.peakZ,
    headR * c.peakWidth,
    HAT_BRIM_THICKNESS,
    headR * c.peakDepth,
    color,
    0,
  );
}

function drawChefHat(headR: number, headY: number): void {
  const c = CHEF_HAT;
  cyl(
    0,
    headY + headR * c.bandY,
    0,
    headR * c.bandRadius,
    headR * c.bandRadius,
    headR * c.bandHeight,
    c.segments,
    CHEF_WHITE,
    PAT.NOISE,
  );
  ball(
    0,
    headY + headR * c.puffY,
    0,
    headR * c.puffRadius,
    CHEF_WHITE,
    PAT.NOISE,
    {
      sy: c.puffStretchY,
    },
  );
}

function drawHelmet(look: ActorLookFull, headR: number, headY: number): void {
  const h = HELMET;
  ball(0, headY + headR * h.y, 0, headR * h.radius, MET.steel, PAT.METAL, {
    ...SOFT_HEAD_SEGMENTS,
    sy: h.stretchY,
  });
  box(
    0,
    headY + headR * h.noseGuardY,
    headR * h.noseGuardZ,
    h.noseGuardWidth,
    headR * h.noseGuardHeight,
    h.noseGuardWidth,
    MET.steel,
    PAT.METAL,
  );
  if (!look.horns) return;
  for (const side of [-1, 1]) {
    cone(
      side * headR * h.hornSpread,
      headY + headR * h.hornY,
      0,
      headR * h.hornRadius,
      headR * h.hornLength,
      h.hornSegments,
      HELMET_HORN_COLOR,
      0,
      { rz: -side * h.hornSplay },
    );
  }
}

function drawKerchief(color: number, headR: number, headY: number): void {
  const k = KERCHIEF;
  ball(
    0,
    headY + headR * k.y,
    headR * k.z,
    headR * k.radius,
    color,
    PAT.NOISE,
    {
      sy: 1,
      ...SOFT_HEAD_SEGMENTS,
    },
  );
}

function drawStrawHat(headR: number, headY: number): void {
  const s = STRAW_HAT;
  cyl(
    0,
    headY + headR * s.y,
    0,
    headR * s.brimRadius,
    headR * s.brimRadius,
    HAT_BRIM_THICKNESS,
    s.brimSegments,
    STRAW_COLOR,
    PAT.STRAW,
  );
  cyl(
    0,
    headY + headR * s.y,
    0,
    headR * s.crownTopRadius,
    headR * s.crownBaseRadius,
    headR * s.crownHeight,
    s.crownSegments,
    STRAW_COLOR,
    PAT.STRAW,
  );
  box(
    0,
    headY + headR * s.bandY,
    0,
    headR * s.bandSize,
    headR * s.bandHeight,
    headR * s.bandSize,
    STRAW_BAND_COLOR,
    0,
    { ry: s.bandTurn, sx: 1 },
  );
}

function drawVeil(color: number, headR: number, headY: number): void {
  const v = VEIL;
  ball(
    0,
    headY + headR * v.y,
    headR * v.z,
    headR * v.radius,
    color,
    PAT.NOISE,
    {
      sy: v.stretchY,
      ...SOFT_HEAD_SEGMENTS,
    },
  );
  box(
    0,
    headY + headR * v.dropY,
    headR * v.dropZ,
    headR * v.dropWidth,
    headR * v.dropHeight,
    headR * v.dropDepth,
    color,
    PAT.NOISE,
  );
  box(
    0,
    headY + headR * v.bandY,
    headR * v.bandZ,
    headR * v.bandWidth,
    headR * v.bandHeight,
    headR * v.bandDepth,
    CHEF_WHITE,
    0,
  );
}

export function drawHat(look: ActorLookFull, p: HumanoidProportions): void {
  const { headR, headY } = p;
  const color = look.hatC ?? DEFAULT_HAT_COLOR;
  if (look.hat === "wizard") drawWizardHat(color, headR, headY);
  if (look.hat === "hood") drawHoodHat(color, headR, headY);
  if (look.hat === "cap") drawCapHat(color, headR, headY);
  if (look.hat === "chef") drawChefHat(headR, headY);
  if (look.hat === "helmet") drawHelmet(look, headR, headY);
  if (look.hat === "kerchief") drawKerchief(color, headR, headY);
  if (look.hat === "straw") drawStrawHat(headR, headY);
  if (look.hat === "veil") drawVeil(color, headR, headY);
}
