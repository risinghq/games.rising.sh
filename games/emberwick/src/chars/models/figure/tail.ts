import { B } from "../../../core/geometry/builder.js";
import { cyl } from "../../../core/geometry/primitives.js";
import { ActorLookFull } from "../../types.js";
import { cone } from "../parts.js";
import { HumanoidProportions } from "../proportions.js";

const TAIL = {
  rootDrop: 0.05,
  rootBack: 0.55,
  swing: 0.9,
  shaftY: -0.4,
  shaftTopRadius: 0.02,
  shaftBaseRadius: 0.035,
  shaftLength: 0.55,
  shaftSegments: 5,
  tipY: 0.12,
  tipRadius: 0.06,
  tipLength: 0.14,
  tipSegments: 4,
};

export function drawTail(look: ActorLookFull, p: HumanoidProportions): void {
  const { torsoH, torsoD } = p;
  B.push(0, -torsoH * TAIL.rootDrop, -torsoD * TAIL.rootBack, 0, TAIL.swing);
  cyl(
    0,
    TAIL.shaftY,
    0,
    TAIL.shaftTopRadius,
    TAIL.shaftBaseRadius,
    TAIL.shaftLength,
    TAIL.shaftSegments,
    look.skin,
    0,
  );
  cone(
    0,
    TAIL.tipY,
    0,
    TAIL.tipRadius,
    TAIL.tipLength,
    TAIL.tipSegments,
    look.skin,
    0,
  );
  B.pop();
}
