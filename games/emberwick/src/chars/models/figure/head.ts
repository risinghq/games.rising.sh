import { PI, shade } from "../../../core/shared.js";
import { ball, box, cyl } from "../../../core/geometry/primitives.js";
import { ActorLookFull } from "../../types.js";
import { cone } from "../parts.js";
import { HumanoidProportions } from "../proportions.js";
import { EYE_COLOR, MOUTH_COLOR } from "./torso.js";

const NECK = { topRadius: 0.05, baseRadius: 0.06, height: 0.07, segments: 6 };
const SKULL = { stretchY: 1.08, widthSegments: 12, heightSegments: 9 };
const FACE = {
  eyeSpread: 0.36,
  eyeY: 0.08,
  eyeZ: 0.9,
  eyeRadius: 0.13,
  eyeSegments: { ws: 6, hs: 4 },
  browY: 0.3,
  browZ: 0.92,
  browWidth: 0.32,
  browHeight: 0.018,
  browDepth: 0.02,
  earSpread: 0.98,
  earY: -0.05,
  earRadius: 0.18,
  earFlatten: 0.5,
  noseY: -0.25,
  noseZ: 0.98,
  noseRadius: 0.13,
  noseLength: 0.32,
  noseSegments: 5,
  noseShade: 0.92,
  mouthY: -0.48,
  mouthZ: 0.9,
  mouthWidth: 0.38,
};

function drawNeckAndSkull(look: ActorLookFull, p: HumanoidProportions): void {
  const { torsoH, headR, headY, scale } = p;
  cyl(
    0,
    torsoH,
    0,
    NECK.topRadius * scale,
    NECK.baseRadius * scale,
    NECK.height,
    NECK.segments,
    look.skin,
    0,
  );
  ball(0, headY - headR, 0, headR, look.skin, 0, {
    sy: SKULL.stretchY,
    ws: SKULL.widthSegments,
    hs: SKULL.heightSegments,
  });
}

// Eyes, brows and ears come in mirrored pairs.
function drawEyesBrowsAndEars(
  look: ActorLookFull,
  p: HumanoidProportions,
): void {
  const { headR, headY } = p;
  for (const side of [-1, 1]) {
    ball(
      side * headR * FACE.eyeSpread,
      headY + headR * FACE.eyeY,
      headR * FACE.eyeZ,
      headR * FACE.eyeRadius,
      EYE_COLOR,
      0,
      FACE.eyeSegments,
    );
    box(
      side * headR * FACE.eyeSpread,
      headY + headR * FACE.browY,
      headR * FACE.browZ,
      headR * FACE.browWidth,
      FACE.browHeight,
      FACE.browDepth,
      look.brow ?? look.hair,
      0,
    );
    ball(
      side * headR * FACE.earSpread,
      headY + headR * FACE.earY,
      0,
      headR * FACE.earRadius,
      look.skin,
      0,
      {
        ...FACE.eyeSegments,
        sx: FACE.earFlatten,
      },
    );
  }
}

function drawNoseAndMouth(look: ActorLookFull, p: HumanoidProportions): void {
  const { headR, headY } = p;
  cone(
    0,
    headY + headR * FACE.noseY,
    headR * FACE.noseZ,
    headR * FACE.noseRadius,
    headR * FACE.noseLength,
    FACE.noseSegments,
    shade(look.skin, FACE.noseShade),
    0,
    { rx: PI / 2 },
  );
  box(
    0,
    headY + headR * FACE.mouthY,
    headR * FACE.mouthZ,
    headR * FACE.mouthWidth,
    0.02,
    0.02,
    MOUTH_COLOR,
    0,
  );
}

export function drawHead(look: ActorLookFull, p: HumanoidProportions): void {
  drawNeckAndSkull(look, p);
  drawEyesBrowsAndEars(look, p);
  drawNoseAndMouth(look, p);
}
