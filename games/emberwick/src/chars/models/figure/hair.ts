import { PAT } from "../../../core/materials/pattern_ids_uniforms.js";
import { ball, box } from "../../../core/geometry/primitives.js";
import { ActorLookFull } from "../../types.js";
import { HumanoidProportions } from "../proportions.js";

const HAIR = {
  capLift: 0.12,
  capBack: -0.06,
  capRadius: 1.06,
  capStretchY: 1.02,
  fringeY: 0.15,
  fringeZ: 0.55,
  fringeWidth: 1.7,
  fringeHeight: 0.42,
  fringeDepth: 0.5,
  fringeTilt: -0.25,
  longY: -2.4,
  longZ: -0.45,
  longWidth: 1.9,
  longHeight: 2.2,
  longDepth: 0.9,
  bunY: 0.75,
  bunZ: -0.6,
  bunRadius: 0.45,
  ponyKnotY: 0.2,
  ponyKnotZ: -1.0,
  ponyKnotRadius: 0.3,
  ponyTailY: -1.6,
  ponyTailZ: -1.1,
  ponyTailWidth: 0.4,
  ponyTailLength: 1.7,
  ponyTailTilt: 0.15,
  braidSpread: 0.7,
  braidY: -2.2,
  braidZ: 0.1,
  braidWidth: 0.32,
  braidLength: 1.9,
};

export function drawHair(look: ActorLookFull, p: HumanoidProportions): void {
  const { headR, headY } = p;
  const color = look.hair;
  const style = look.hairStyle;
  if (style !== "bald") {
    ball(
      0,
      headY - headR + headR * HAIR.capLift,
      headR * HAIR.capBack,
      headR * HAIR.capRadius,
      color,
      PAT.NOISE,
      {
        sy: HAIR.capStretchY,
        ws: 12,
        hs: 8,
      },
    );
    box(
      0,
      headY + headR * HAIR.fringeY,
      headR * HAIR.fringeZ,
      headR * HAIR.fringeWidth,
      headR * HAIR.fringeHeight,
      headR * HAIR.fringeDepth,
      color,
      PAT.NOISE,
      { rx: HAIR.fringeTilt },
    );
  }
  if (style === "long") {
    box(
      0,
      headY + headR * HAIR.longY,
      headR * HAIR.longZ,
      headR * HAIR.longWidth,
      headR * HAIR.longHeight,
      headR * HAIR.longDepth,
      color,
      PAT.NOISE,
    );
  }
  if (style === "bun") {
    ball(
      0,
      headY + headR * HAIR.bunY,
      headR * HAIR.bunZ,
      headR * HAIR.bunRadius,
      color,
      PAT.NOISE,
    );
  }
  if (style === "pony") {
    ball(
      0,
      headY + headR * HAIR.ponyKnotY,
      headR * HAIR.ponyKnotZ,
      headR * HAIR.ponyKnotRadius,
      color,
      PAT.NOISE,
    );
    box(
      0,
      headY + headR * HAIR.ponyTailY,
      headR * HAIR.ponyTailZ,
      headR * HAIR.ponyTailWidth,
      headR * HAIR.ponyTailLength,
      headR * HAIR.ponyTailWidth,
      color,
      PAT.NOISE,
      { rx: HAIR.ponyTailTilt },
    );
  }
  if (style === "braids") {
    for (const side of [-1, 1]) {
      box(
        side * headR * HAIR.braidSpread,
        headY + headR * HAIR.braidY,
        headR * HAIR.braidZ,
        headR * HAIR.braidWidth,
        headR * HAIR.braidLength,
        headR * HAIR.braidWidth,
        color,
        PAT.NOISE,
      );
    }
  }
}
