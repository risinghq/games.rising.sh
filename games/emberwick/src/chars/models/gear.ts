// ---- humanoid cloak and carried gear ------------------------------------------------------------
import { PI } from "../../core/shared.js";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { B } from "../../core/geometry/builder.js";
import { ball, box, cyl } from "../../core/geometry/primitives.js";
import { MET, WOOD } from "../../props/context.js";
import type { ActorLookFull } from "../types.js";
import type { HumanoidProportions } from "./proportions.js";

const CLOAK = {
  y: -0.55,
  z: -0.62,
  width: 1.15,
  height: 1.5,
  thickness: 0.05,
  tilt: 0.08,
  collarY: 0.88,
  collarZ: -0.2,
  collarWidth: 1.1,
  collarHeight: 0.1,
  collarDepth: 0.9,
};

export function drawCloak(color: number, p: HumanoidProportions): void {
  const { torsoH, torsoW, torsoD } = p;
  box(
    0,
    torsoH * CLOAK.y,
    torsoD * CLOAK.z,
    torsoW * CLOAK.width,
    torsoH * CLOAK.height,
    CLOAK.thickness,
    color,
    PAT.NOISE,
    { rx: CLOAK.tilt },
  );
  box(
    0,
    torsoH * CLOAK.collarY,
    torsoD * CLOAK.collarZ,
    torsoW * CLOAK.collarWidth,
    CLOAK.collarHeight,
    torsoD * CLOAK.collarDepth,
    color,
    PAT.NOISE,
  );
}

const BACK_AXE = {
  y: 0.5,
  z: -0.75,
  lean: 0.6,
  haftY: -0.55,
  haftRadius: 0.025,
  haftLength: 1.15,
  haftSegments: 5,
  bladeSpread: 0.12,
  bladeY: 0.4,
  bladeWidth: 0.26,
  bladeHeight: 0.24,
  bladeThickness: 0.03,
};

const BACK_PACK = {
  color: 0x6a4a2a,
  y: 0.3,
  z: -0.85,
  width: 0.7,
  height: 0.55,
  depth: 0.18,
  rollColor: 0x8a6a4a,
  rollSide: 0.3,
  rollY: 0.88,
  rollRadius: 0.06,
  rollLength: 0.6,
  rollSegments: 7,
};

export function drawBackItem(
  look: ActorLookFull,
  p: HumanoidProportions,
): void {
  const { torsoH, torsoW, torsoD } = p;
  if (look.back === "axe") {
    const a = BACK_AXE;
    B.push(0, torsoH * a.y, torsoD * a.z, 0, 0, a.lean);
    cyl(
      0,
      a.haftY,
      0,
      a.haftRadius,
      a.haftRadius,
      a.haftLength,
      a.haftSegments,
      WOOD.mid,
    );
    for (const side of [1, -1]) {
      box(
        side * a.bladeSpread,
        a.bladeY,
        0,
        a.bladeWidth,
        a.bladeHeight,
        a.bladeThickness,
        MET.steel,
        PAT.METAL,
      );
    }
    B.pop();
  }
  if (look.back === "pack") {
    const k = BACK_PACK;
    box(
      0,
      torsoH * k.y,
      torsoD * k.z,
      torsoW * k.width,
      torsoH * k.height,
      k.depth,
      k.color,
      PAT.NOISE,
    );
    cyl(
      torsoW * k.rollSide,
      torsoH * k.rollY,
      torsoD * k.z,
      k.rollRadius,
      k.rollRadius,
      torsoW * k.rollLength,
      k.rollSegments,
      k.rollColor,
      PAT.NOISE,
      { rz: PI / 2 },
    );
  }
}

const HIP_SWORD = {
  side: -0.55,
  y: 0.3,
  z: 0.02,
  swing: 0.35,
  lean: 0.1,
  scabbardColor: 0x3a2a1e,
  scabbardY: -0.75,
  scabbardWidth: 0.07,
  scabbardLength: 0.75,
  scabbardDepth: 0.04,
  guardWidth: 0.2,
  guardHeight: 0.04,
  guardDepth: 0.05,
  gripColor: 0x4a2a1a,
  gripY: 0.04,
  gripSize: 0.035,
  gripLength: 0.15,
};

const CHEST_LUTE = {
  x: 0.02,
  y: 0.2,
  z: 0.7,
  lean: -0.8,
  bodyColor: 0xb07a3a,
  bodyRadius: 0.17,
  bodyFlatten: 0.45,
  bodyStretchY: 1.15,
  neckColor: 0x6a4a2a,
  neckY: 0.14,
  neckZ: 0.03,
  neckWidth: 0.05,
  neckLength: 0.45,
  neckDepth: 0.03,
};

export function drawHipAndChestItems(
  look: ActorLookFull,
  p: HumanoidProportions,
): void {
  const { torsoH, torsoW, torsoD } = p;
  if (look.hip === "sword") {
    const s = HIP_SWORD;
    B.push(torsoW * s.side, torsoH * s.y, s.z, 0, s.swing, s.lean);
    box(
      0,
      s.scabbardY,
      0,
      s.scabbardWidth,
      s.scabbardLength,
      s.scabbardDepth,
      s.scabbardColor,
    );
    box(
      0,
      0,
      0,
      s.guardWidth,
      s.guardHeight,
      s.guardDepth,
      MET.brass,
      PAT.METAL,
    );
    box(0, s.gripY, 0, s.gripSize, s.gripLength, s.gripSize, s.gripColor);
    B.pop();
  }
  if (look.chest === "lute") {
    const l = CHEST_LUTE;
    B.push(l.x, torsoH * l.y, torsoD * l.z, 0, 0, l.lean);
    ball(0, 0, 0, l.bodyRadius, l.bodyColor, PAT.PLANK, {
      sz: l.bodyFlatten,
      sy: l.bodyStretchY,
    });
    box(
      0,
      l.neckY,
      l.neckZ,
      l.neckWidth,
      l.neckLength,
      l.neckDepth,
      l.neckColor,
    );
    B.pop();
  }
}
