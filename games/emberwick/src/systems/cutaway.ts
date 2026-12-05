// ---- cutaway ---------------------------------------------------------------------------
import { dampf } from "../core/shared.js";
import { SU } from "../core/materials/pattern_ids_uniforms.js";
import { pip } from "../core/physics.js";
import { fadeGroups } from "../core/fade_groups.js";
import type { Building } from "../core/geometry/building_state.js";
import { BUILDINGS } from "../core/geometry/building_state.js";
import { camera } from "../world/scene.js";
import { UG } from "../under/state.js";
import { player } from "../chars/population/placement.js";
import type { ActorCut, ActorHook } from "./particles.js";
import { CAM } from "./camera.js";
import { EDITOR } from "../editor/api.js";

export const CUT: ActorCut = {
  b: null,
  f: 0,
  enabled: true,
  occ: true,
  occK: 1,
  faded: 0,
};
export const HOOKS: { enter: ActorHook[]; floor: ActorHook[] } = {
  enter: [],
  floor: [],
};
export function updateCutaway(dt: number) {
  let nb: Building | null = null;
  for (const b of BUILDINGS) {
    const poly = b === CUT.b ? b.zoneOut : b.zone;
    if (!poly) continue;
    if (
      pip(poly, player.x, player.z) &&
      player.y > (b.s.y || 0) - (b.s.cellar ? 2.2 : 0.6) &&
      player.y < (b.s.y || 0) + b.wallTop + 0.5
    ) {
      nb = b;
      break;
    }
  }
  if (UG.zone || EDITOR.active) nb = null;
  const f = nb ? nb.floorOf(player.y) : 0;
  if (nb !== CUT.b) {
    CUT.b = nb;
    CUT.f = f;
    HOOKS.enter.forEach((h) => h(nb, f));
  } else if (nb && f !== CUT.f) {
    CUT.f = f;
    HOOKS.floor.forEach((h) => h(nb, f));
  }
  const cx = camera.position.x,
    cz = camera.position.z;
  let faded = 0;
  for (const g of fadeGroups) {
    let t = 1;
    const b = g.building;
    if (CUT.enabled && b && b === nb) {
      if (g.kind === "roof") t = 0;
      else if (g.kind !== "base" && g.floor > f) t = 0;
      else if (g.plane && g.floor === f) {
        const P = g.plane;
        const sp = (player.x - P.px) * P.nx + (player.z - P.pz) * P.nz;
        const sc = (cx - P.px) * P.nx + (cz - P.pz) * P.nz;
        if (sp * sc < 0 && Math.abs(sp) > 0.04) {
          if (g.kind === "iwall") {
            const k = sp / (sp - sc),
              ix = player.x + (cx - player.x) * k,
              iz = player.z + (cz - player.z) * k;
            const u = (ix - P.px) * P.tx + (iz - P.pz) * P.tz;
            if (Math.abs(u) < P.hl + 1.2) t = g.ghost;
          } else t = g.ghost;
        }
      }
    }
    g.target = t;
    if (t < 0.99) faded++;
    if (g.fade !== t) {
      g.fade = dampf(g.fade, t, 7.5, dt);
      if (Math.abs(g.fade - t) < 0.004) g.fade = t;
      g.apply();
    }
  }
  CUT.faded = faded;
  // screen-space occlusion circle around the player (outdoor trees, roofs, other buildings)
  CUT.occK = dampf(CUT.occK, CUT.occ ? 1 : 0, 6, dt);
  SU.uOccOn.value = CAM.intro || EDITOR.active ? 0 : CUT.occK;
  // the camera tilts in while the player is inside a building or underground
  CAM.inK = dampf(CAM.inK, (CUT.b && CUT.enabled) || UG.zone ? 1 : 0, 3, dt);
}
