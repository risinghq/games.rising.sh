// ---- items a humanoid holds in one hand ---------------------------------------------------------
// Each item is drawn in the hand's local space, which hangs below the wrist.
import { PI, V3 } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import {
  ball,
  box,
  cyl,
  lathe,
  sph,
  torus,
} from "../../core/geometry/primitives.js";
import { MET, WOOD, flame } from "../../props/context.js";
import type { ActorLookFull, ActorRig } from "../types.js";
import { cone, partMesh } from "./parts.js";

const HAND_FORWARD = 0.02;
const RIGHT_HAND = 1;
const LEFT_HAND = -1;

const STAFF = {
  shaftColor: 0x5a3a24,
  shaftY: -0.5,
  shaftTopRadius: 0.025,
  shaftBaseRadius: 0.03,
  shaftLength: 1.75,
  ringColor: 0x6a4a2a,
  ringY: 1.25,
  ringRadius: 0.09,
  ringTube: 0.02,
  orbColor: 0x9ae8ff,
  orbY: 1.3,
  orbRadius: 0.075,
  orbGlow: 3.2,
};

function drawStaff(): void {
  const s = STAFF;
  cyl(
    0,
    s.shaftY,
    0,
    s.shaftTopRadius,
    s.shaftBaseRadius,
    s.shaftLength,
    6,
    s.shaftColor,
    PAT.BARK,
  );
  torus(0, s.ringY, 0, s.ringRadius, s.ringTube, 4, 8, s.ringColor);
  sph(0, s.orbY, 0, s.orbRadius, s.orbColor, 0, { det: 1, em: s.orbGlow });
}

function drawHammer(): void {
  cyl(0, -0.05, 0, 0.022, 0.022, 0.45, 5, WOOD.mid, 0, { rx: PI / 2 + 0.2 });
  box(0, -0.03, 0.42, 0.22, 0.1, 0.1, MET.iron, PAT.METAL);
}

function drawLadle(): void {
  cyl(0, 0, 0, 0.018, 0.018, 0.75, 5, WOOD.light, 0, { rx: PI - 0.3 });
  ball(0, -0.7, -0.2, 0.07, MET.iron, 0);
}

function drawBook(): void {
  box(0, 0, 0.1, 0.22, 0.04, 0.3, 0x6a2a2a, PAT.NOISE, { rx: -0.6 });
}

function drawMug(): void {
  cyl(0, -0.02, 0.06, 0.05, 0.045, 0.12, 8, WOOD.light, PAT.PLANK);
}

function drawSpear(): void {
  cyl(0, -0.9, 0, 0.022, 0.022, 2.3, 5, WOOD.mid);
  cone(0, 1.4, 0, 0.05, 0.25, 4, MET.steel, PAT.METAL);
}

const BASKET = {
  wickerColor: 0xa8844e,
  handleColor: 0x8a6a3a,
  appleColor: 0xc0302a,
  pearColor: 0x9cbf3a,
};

function drawBasket(): void {
  const b = BASKET;
  lathe(
    0,
    -0.12,
    0.06,
    [
      [0.001, 0],
      [0.13, 0],
      [0.18, 0.15],
      [0.001, 0.15],
    ],
    8,
    b.wickerColor,
    PAT.STRAW,
  );
  torus(0, 0.03, 0.06, 0.15, 0.012, 3, 8, b.handleColor, 0, {
    ry: PI / 2,
    arc: PI,
  });
  ball(0.05, 0.05, 0.06, 0.05, b.appleColor, 0);
  ball(-0.05, 0.05, 0.08, 0.05, b.pearColor, 0);
}

function drawFishingRod(): void {
  cyl(0, 0, 0, 0.015, 0.02, 2.4, 5, WOOD.light, 0, { rx: 1.05 });
}

function drawPitchfork(): void {
  const tineSpacing = 0.06;
  cyl(0, -0.9, 0, 0.022, 0.022, 2.0, 5, WOOD.mid);
  for (const tine of [-1, 0, 1]) {
    cyl(tine * tineSpacing, 1.1, 0, 0.01, 0.012, 0.3, 4, MET.iron);
  }
  box(0, 1.08, 0, 0.16, 0.03, 0.03, MET.iron);
}

function drawCandle(): void {
  const waxHeight = 0.2;
  cyl(0, 0, 0.08, 0.025, 0.025, waxHeight, 6, 0xf1e4c0);
  flame(0, waxHeight, 0.08, 1.1);
}

function drawKnittingNeedles(): void {
  for (const side of [-1, 1]) {
    cyl(side * 0.04, 0, 0.1, 0.006, 0.006, 0.28, 4, 0xc8b08a, 0, {
      rz: side * 0.6,
    });
  }
  ball(0, -0.05, 0.12, 0.06, 0xb83a5a, PAT.NOISE);
}

function drawQuill(): void {
  cyl(0, 0, 0.05, 0.004, 0.012, 0.25, 4, 0xf4f0e8, 0, { rx: 0.4 });
}

interface HeldItem {
  hand: number;
  draw: () => void;
}

const HELD_ITEMS: Record<string, HeldItem> = {
  staff: { hand: RIGHT_HAND, draw: drawStaff },
  hammer: { hand: RIGHT_HAND, draw: drawHammer },
  ladle: { hand: RIGHT_HAND, draw: drawLadle },
  book: { hand: LEFT_HAND, draw: drawBook },
  mug: { hand: RIGHT_HAND, draw: drawMug },
  spear: { hand: RIGHT_HAND, draw: drawSpear },
  basket: { hand: LEFT_HAND, draw: drawBasket },
  rod: { hand: RIGHT_HAND, draw: drawFishingRod },
  pitchfork: { hand: RIGHT_HAND, draw: drawPitchfork },
  candle: { hand: RIGHT_HAND, draw: drawCandle },
  needles: { hand: RIGHT_HAND, draw: drawKnittingNeedles },
  quill: { hand: RIGHT_HAND, draw: drawQuill },
};

// Hangs the held item under the wrist and records the staff's glowing orb.
export function attachHeldItem(
  rig: ActorRig,
  look: ActorLookFull,
  armLen: number,
): void {
  const spec = look.item ? HELD_ITEMS[look.item] : undefined;
  if (!spec) return;
  const arm = spec.hand === RIGHT_HAND ? rig.armR : rig.armL;
  rig.item = partMesh(spec.draw, arm, 0, -armLen, HAND_FORWARD);
  if (look.item === "staff") rig.orb = new V3(0, STAFF.orbY, 0);
}
