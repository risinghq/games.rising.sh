// ---- cutaway ---------------------------------------------------------------------------
import { dampf } from "../core/shared.js";
import { SU } from "../core/materials/pattern-ids-uniforms.js";
import { pip } from "../core/physics.js";
import type { FadeGroup } from "../core/fade-groups.js";
import { fadeGroups } from "../core/fade-groups.js";
import type { Building } from "../core/geometry/building-state.js";
import { BUILDINGS } from "../core/geometry/building-state.js";
import { camera } from "../registry/scene.js";
import { UG } from "../under/state.js";
import { player } from "../registry/placement.js";
import type { ActorCut, ActorHook } from "./particles.js";
import { CAM } from "../registry/cam.js";
import { EDITOR } from "../registry/editor.js";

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
  const nb = buildingAt();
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
    const t = fadeTarget(g, nb, f, cx, cz);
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
// the building the player stands in; the one already cut away keeps them a little longer (its outer zone)
function buildingAt(): Building | null {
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
  return nb;
}
// how visible a group should be: roofs and upper floors of the building the player is in hide, walls between player and camera ghost
function fadeTarget(
  g: FadeGroup,
  nb: Building | null,
  f: number,
  cx: number,
  cz: number,
): number {
  const b = g.building;
  if (!CUT.enabled || !b || b !== nb) return 1;
  if (g.kind === "roof") return 0;
  if (g.kind !== "base" && g.floor > f) return 0;
  if (!g.plane || g.floor !== f) return 1;
  const P = g.plane;
  const sp = (player.x - P.px) * P.nx + (player.z - P.pz) * P.nz;
  const sc = (cx - P.px) * P.nx + (cz - P.pz) * P.nz;
  if (!(sp * sc < 0 && Math.abs(sp) > 0.04)) return 1;
  if (g.kind !== "iwall") return g.ghost;
  // an inner wall ghosts only where the sight line crosses it
  const k = sp / (sp - sc),
    ix = player.x + (cx - player.x) * k,
    iz = player.z + (cz - player.z) * k;
  const u = (ix - P.px) * P.tx + (iz - P.pz) * P.tz;
  return Math.abs(u) < P.hl + 1.2 ? g.ghost : 1;
}
