// ---- the humanoid rig --------------------------------------------------------------------------
import * as THREE from "three";
import { PAT } from "../../core/materials/pattern-ids-uniforms.js";
import { ball, box } from "../../core/geometry/primitives.js";
import type { ActorLook, ActorLookFull, ActorRig } from "../types.js";
import { partMesh } from "./parts.js";
import { makeBlobShadow } from "./blob-shadow.js";
import type { HumanoidProportions } from "./proportions.js";
import { DEFAULT_HUMANOID_LOOK, humanoidProportions } from "./proportions.js";
import { drawTorso } from "./figure/torso.js";
import { drawHead } from "./figure/head.js";
import { drawHair } from "./figure/hair.js";
import { drawEarsAndHorns } from "./figure/ears-horns.js";
import { drawTail } from "./figure/tail.js";
import { drawBeard } from "./figure/beard.js";
import { drawHat } from "./headwear.js";
import { drawBackItem, drawCloak, drawHipAndChestItems } from "./gear.js";
import { attachHeldItem } from "./held-items.js";

const UPPER_ARM = {
  y: 0.55,
  width: 0.11,
  length: 0.62,
  depth: 0.12,
  taper: 0.95,
};
const FOREARM = { y: 0.95, width: 0.095, length: 0.42, depth: 0.1 };
const HAND = {
  forward: 0.01,
  radius: 0.06,
  widthSegments: 6,
  heightSegments: 5,
};
const SHOULDER_GAP = 0.065;

const THIGH = { width: 0.13, depth: 0.14, taper: 0.9, overlap: 0.02 };
const SHIN = { width: 0.12, depth: 0.13, kneeGap: 0.1 };
const BOOT = { width: 0.135, forward: 0.03, height: 0.22, depth: 0.2 };
const HIP_SPREAD = 0.24;

// Torso, head, hair, hat, beard, cloak and the carried gear, drawn as one mesh.
function drawBody(look: ActorLookFull, p: HumanoidProportions): void {
  drawTorso(look, p);
  drawHead(look, p);
  drawHair(look, p);
  drawEarsAndHorns(look, p);
  if (look.tail) drawTail(look, p);
  drawBeard(look, p);
  drawHat(look, p);
  if (look.cloak) drawCloak(look.cloak, p);
  drawBackItem(look, p);
  drawHipAndChestItems(look, p);
}

function drawArm(look: ActorLookFull, p: HumanoidProportions): void {
  const { scale, width, armLen } = p;
  const sleeve = look.sleeve ?? look.shirt;
  box(
    0,
    -armLen * UPPER_ARM.y,
    0,
    UPPER_ARM.width * scale * width * UPPER_ARM.taper,
    armLen * UPPER_ARM.length,
    UPPER_ARM.depth * scale,
    sleeve,
    PAT.NOISE,
  );
  box(
    0,
    -armLen * FOREARM.y,
    0,
    FOREARM.width * scale,
    armLen * FOREARM.length,
    FOREARM.depth * scale,
    look.sleeve2 ?? look.sleeve ?? look.shirt,
    PAT.NOISE,
  );
  ball(0, -armLen, HAND.forward, HAND.radius * scale, look.skin, 0, {
    ws: HAND.widthSegments,
    hs: HAND.heightSegments,
  });
}

function drawThigh(look: ActorLookFull, p: HumanoidProportions): void {
  const { scale, width, thigh } = p;
  box(
    0,
    -thigh,
    0,
    THIGH.width * scale * width * THIGH.taper,
    thigh + THIGH.overlap,
    THIGH.depth * scale,
    look.pants,
    PAT.NOISE,
  );
}

function drawShinAndBoot(look: ActorLookFull, p: HumanoidProportions): void {
  const { scale, width, thigh } = p;
  box(
    0,
    -thigh + SHIN.kneeGap,
    0,
    SHIN.width * scale * width * THIGH.taper,
    thigh - SHIN.kneeGap,
    SHIN.depth * scale,
    look.pants,
    PAT.NOISE,
  );
  box(
    0,
    -thigh,
    BOOT.forward,
    BOOT.width * scale * width * THIGH.taper,
    BOOT.height,
    BOOT.depth * scale,
    look.boots,
    PAT.NOISE,
  );
}

// look: { skin, hair, hairStyle, beard, shirt, pants, boots, belt, cloak, hood, hat, hatC, apron, dress, build, item, itemL, back }
export function makeHumanoid(look: ActorLook = {}): ActorRig {
  const full = Object.assign({}, DEFAULT_HUMANOID_LOOK, look) as ActorLookFull;
  const p = humanoidProportions(full);
  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = p.legH;
  root.add(hips);
  const rig = {} as ActorRig;

  rig.body = partMesh(() => drawBody(full, p), hips);

  for (const side of [-1, 1]) {
    const arm = partMesh(
      () => drawArm(full, p),
      hips,
      side * (p.torsoW / 2 + SHOULDER_GAP * p.scale),
      p.shoulderY,
    );
    if (side > 0) rig.armR = arm;
    else rig.armL = arm;
  }
  attachHeldItem(rig, full, p.armLen);

  for (const side of [-1, 1]) {
    const leg = partMesh(
      () => drawThigh(full, p),
      hips,
      side * p.torsoW * HIP_SPREAD,
    );
    const knee = partMesh(() => drawShinAndBoot(full, p), leg, 0, -p.thigh);
    if (side > 0) {
      rig.legR = leg;
      rig.kneeR = knee;
    } else {
      rig.legL = leg;
      rig.kneeL = knee;
    }
  }

  rig.blob = makeBlobShadow(p.torsoW);
  root.add(rig.blob);
  return Object.assign(rig, {
    root,
    hips,
    legH: p.legH,
    torsoH: p.torsoH,
    headY: p.headTopY,
    look: full,
    tw: p.torsoW,
  });
}
