import type { ActorLookFull } from "../../types.js";
import { cone } from "../parts.js";
import type { HumanoidProportions } from "../proportions.js";

const DEFAULT_HORN_COLOR = 0x2a1a14;
const ELF_EAR = {
  spread: 0.95,
  y: -0.1,
  radius: 0.14,
  length: 0.7,
  segments: 4,
  splay: 1.1,
};
const HORN = {
  spread: 0.55,
  y: 0.55,
  z: 0.1,
  radius: 0.2,
  length: 0.85,
  segments: 5,
  splay: 0.45,
  tilt: -0.2,
};

// Pointed elf ears and curved horns; a helmet carries its own horns.
export function drawEarsAndHorns(
  look: ActorLookFull,
  p: HumanoidProportions,
): void {
  const { headR, headY } = p;
  if (look.ears === "elf") {
    for (const side of [-1, 1]) {
      cone(
        side * headR * ELF_EAR.spread,
        headY + headR * ELF_EAR.y,
        0,
        headR * ELF_EAR.radius,
        headR * ELF_EAR.length,
        ELF_EAR.segments,
        look.skin,
        0,
        { rz: -side * ELF_EAR.splay },
      );
    }
  }
  if (look.horns && look.hat !== "helmet") {
    for (const side of [-1, 1]) {
      cone(
        side * headR * HORN.spread,
        headY + headR * HORN.y,
        headR * HORN.z,
        headR * HORN.radius,
        headR * HORN.length,
        HORN.segments,
        look.hornC ?? DEFAULT_HORN_COLOR,
        0,
        { rz: -side * HORN.splay, rx: HORN.tilt },
      );
    }
  }
}
