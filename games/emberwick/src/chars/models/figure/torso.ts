// ---- humanoid torso and skirt ------------------------------------------------------------------
// Face and hair offsets elsewhere in this folder are fractions of the head radius, so they follow the build.
import { PAT } from "../../../core/materials/pattern_ids_uniforms.js";
import { box, lathe } from "../../../core/geometry/primitives.js";
import { MET } from "../../../props/context.js";
import { ActorLookFull } from "../../types.js";
import { HumanoidProportions } from "../proportions.js";

export const EYE_COLOR = 0x1e1612;
export const MOUTH_COLOR = 0x8a4a3a;

const TORSO = {
  hipsWidth: 0.92,
  hipsHeight: 0.45,
  chestY: 0.38,
  chestHeight: 0.62,
  chestDepth: 1.05,
  chestAo: 0.15,
  beltY: 0.32,
  beltWidth: 0.96,
  beltHeight: 0.07,
  beltDepth: 1.1,
  buckleY: 0.33,
  buckleZ: 0.56,
  apronDrop: 0.6,
  apronZ: 0.55,
  apronWidth: 0.75,
  apronHeight: 1.15,
  skirtDrop: 0.8,
  skirtHemWidth: 0.82,
  skirtKneeWidth: 0.62,
  skirtKneeHeight: 0.55,
  skirtWaistWidth: 0.5,
  skirtTop: 0.02,
  skirtSegments: 9,
  mailY: 0.05,
  mailWidth: 1.04,
  mailHeight: 0.55,
  mailDepth: 1.08,
};

export function drawTorso(look: ActorLookFull, p: HumanoidProportions): void {
  const { torsoH, torsoW, torsoD, legH } = p;
  box(
    0,
    0,
    0,
    torsoW * TORSO.hipsWidth,
    torsoH * TORSO.hipsHeight,
    torsoD,
    look.dress ?? look.pants,
    PAT.NOISE,
  );
  box(
    0,
    torsoH * TORSO.chestY,
    0,
    torsoW,
    torsoH * TORSO.chestHeight,
    torsoD * TORSO.chestDepth,
    look.shirt,
    PAT.NOISE,
    { ao: TORSO.chestAo },
  );
  box(
    0,
    torsoH * TORSO.beltY,
    0,
    torsoW * TORSO.beltWidth,
    TORSO.beltHeight,
    torsoD * TORSO.beltDepth,
    look.belt,
    0,
  );
  box(
    0,
    torsoH * TORSO.buckleY,
    torsoD * TORSO.buckleZ,
    0.06,
    0.05,
    0.02,
    MET.brass,
    PAT.METAL,
  );
  if (look.apron) {
    box(
      0,
      -torsoH * TORSO.apronDrop,
      torsoD * TORSO.apronZ,
      torsoW * TORSO.apronWidth,
      torsoH * TORSO.apronHeight,
      0.02,
      look.apron,
      PAT.NOISE,
    );
  }
  if (look.dress) drawSkirt(look.dress, torsoW, legH);
  if (look.mail) {
    box(
      0,
      torsoH * TORSO.mailY,
      0,
      torsoW * TORSO.mailWidth,
      torsoH * TORSO.mailHeight,
      torsoD * TORSO.mailDepth,
      MET.steel,
      PAT.METAL,
    );
  }
}

function drawSkirt(color: number, torsoW: number, legH: number): void {
  const skirtBottom = legH * TORSO.skirtDrop;
  lathe(
    0,
    -skirtBottom,
    0,
    [
      [torsoW * TORSO.skirtHemWidth, 0],
      [torsoW * TORSO.skirtKneeWidth, legH * TORSO.skirtKneeHeight],
      [torsoW * TORSO.skirtWaistWidth, skirtBottom + TORSO.skirtTop],
      [0.001, skirtBottom + TORSO.skirtTop],
    ],
    TORSO.skirtSegments,
    color,
    PAT.NOISE,
  );
}
