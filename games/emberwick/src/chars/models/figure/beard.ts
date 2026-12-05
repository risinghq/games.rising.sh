import { PI } from "../../../core/shared.js";
import { PAT } from "../../../core/materials/pattern_ids_uniforms.js";
import { ball, box, cyl } from "../../../core/geometry/primitives.js";
import { MET } from "../../../props/context.js";
import { ActorLookFull } from "../../types.js";
import { cone } from "../parts.js";
import { HumanoidProportions } from "../proportions.js";

const BEARD = {
  full: { y: -1.25, z: 0.48, radius: 0.62, stretchY: 1.1, flatten: 0.8 },
  long: { y: -1.2, z: 0.5, radius: 0.7, flatten: 0.8 },
  longTip: { y: -2.9, z: 0.62, radius: 0.62, length: 1.9, segments: 6 },
  longRing: {
    spread: 0.25,
    y: -3.1,
    z: 0.7,
    radius: 0.12,
    length: 0.14,
    segments: 6,
  },
  mustache: { y: -0.42, z: 0.95, width: 0.8, height: 0.14, depth: 0.04 },
};

export function drawBeard(look: ActorLookFull, p: HumanoidProportions): void {
  const { headR, headY } = p;
  const color = look.beardC ?? look.hair;
  if (look.beard === "full") {
    const b = BEARD.full;
    ball(
      0,
      headY + headR * b.y,
      headR * b.z,
      headR * b.radius,
      color,
      PAT.NOISE,
      {
        sy: b.stretchY,
        sz: b.flatten,
      },
    );
  }
  if (look.beard === "long") {
    const b = BEARD.long;
    const tip = BEARD.longTip;
    const ring = BEARD.longRing;
    ball(
      0,
      headY + headR * b.y,
      headR * b.z,
      headR * b.radius,
      color,
      PAT.NOISE,
      {
        sz: b.flatten,
      },
    );
    cone(
      0,
      headY + headR * tip.y,
      headR * tip.z,
      headR * tip.radius,
      headR * tip.length,
      tip.segments,
      color,
      PAT.NOISE,
      { rx: PI },
    );
    for (const side of [-1, 1]) {
      cyl(
        side * headR * ring.spread,
        headY + headR * ring.y,
        headR * ring.z,
        headR * ring.radius,
        headR * ring.radius,
        headR * ring.length,
        ring.segments,
        MET.gold,
        PAT.METAL,
      );
    }
  }
  if (look.beard === "mustache") {
    const m = BEARD.mustache;
    box(
      0,
      headY + headR * m.y,
      headR * m.z,
      headR * m.width,
      headR * m.height,
      m.depth,
      color,
      0,
    );
  }
}
