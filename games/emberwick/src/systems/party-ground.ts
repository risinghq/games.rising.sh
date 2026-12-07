import { groundAt } from "../core/terrain/ground.js";
import { CAM } from "../registry/cam.js";
import { PARTY, player } from "../registry/placement.js";

// Puts every companion on the ground under it and re-aims the camera at the player.
export function fixPartyY() {
  for (const c of PARTY) {
    c.y = groundAt(c.x, c.z, player.y + 0.5).h;
    c.smoothY = c.y;
  }
  CAM.tgt.y = player.y + 1;
}
