// ---- opening and closing --------------------------------------------------------------------------------------------------
import { PI } from "../core/shared.js";
import { terrainH } from "../core/terrain/height-cache.js";
import { pushOut } from "../core/terrain/ground.js";
import { renderer, scene } from "../world/scene.js";
import { UG } from "../under/state.js";
import { PARTY, player } from "../chars/population/placement.js";
import { TIME } from "../systems/lighting/time-keys.js";
import { CAM } from "../systems/camera.js";
import { INPUT, KEYS } from "../systems/input/state.js";
import { teleportParty } from "../systems/companions.js";
import { $ } from "../ui/shared.js";
import { fixPartyY } from "../ui/support.js";
import { UI } from "../ui/compose.js";
import { G } from "../state.js";
import { DLG } from "../dialog/dialogue.js";
import { SCENE } from "../dialog/scene.js";
import { COMBAT } from "../combat/enemy-core/state-stats.js";
import { killEnemy } from "../combat/enemy-core/enemy-lifecycle.js";
import { AREAS } from "../areas/runtime/area-registry/registry.js";
import type { EditorOpts } from "./types-state.js";
import { EDIT, editorRuntime } from "./types-state.js";
import { edSelect, edSetArea, edSetTool } from "./objects/index.js";
import { edHint, edInit, edRefreshAll } from "./view-slot.js";
import { edFlushText } from "./text.js";
import { edCloseModal } from "./dialogs/modal.js";

function editAllowed() {
  if (EDIT.on) return true;
  if (SCENE.active || DLG.active) return "Not in the middle of a scene.";
  if (UG.zone) return "Come back up into the open air first.";
  if (COMBAT.down) return "Not right now.";
  return true;
}
export function editOpen(o: EditorOpts = {}) {
  if (EDIT.on) return;
  const ok = o.fromTitle ? true : editAllowed();
  if (ok !== true) {
    UI.toast("Area editor", ok, "info");
    return;
  }
  edInit();
  UI.closeModals();
  EDIT.on = true;
  EDIT.fromTitle = !!o.fromTitle;
  for (const e of COMBAT.enemies.slice())
    if (e.alive && !e.boss) killEnemy(e, true);
  EDIT.savedTime = TIME.h;
  INPUT.target = null;
  INPUT.goal = null;
  KEYS.clear();
  EDIT.keys.clear();
  const C = EDIT.cam;
  C.tx = CAM.intro ? -3 : CAM.tgt.x;
  C.tz = CAM.intro ? 8 : CAM.tgt.z;
  C.ty = terrainH(C.tx, C.tz) + 1;
  C.yaw = C.yawT = CAM.intro ? PI / 4 : CAM.yaw;
  C.pitch = C.pitchT = 0.95;
  C.dist = C.distT = 36;
  if (o.fromTitle) {
    CAM.intro = false;
    $("intro").classList.add("gone");
  }
  $("hud").classList.add("editing");
  $("editor").hidden = false;
  if (innerWidth < 760) $("editor").classList.add("side-off"); // small screens start with the view, not the panel
  const runtime = editorRuntime();
  if (!runtime) return;
  scene.add(runtime.ov);
  // the area you're standing in; else the last one you worked on (flying to it from the title, or if it's close by)
  const here = AREAS.at(C.tx, C.tz),
    last = AREAS.byId(AREAS.cur!) || AREAS.list[AREAS.list.length - 1] || null;
  const lastNear =
    last &&
    last.hdr &&
    Math.hypot(last.hdr.x - C.tx, last.hdr.z - C.tz) < last.hdr.r + 90;
  edSetArea(here || (o.fromTitle || lastNear ? last : null), {
    fly: !here && !!o.fromTitle && !!last,
  });
  edSetTool(null);
  edRefreshAll();
  edHint();
  renderer.domElement.focus?.({ preventScroll: true });
}
export function editClose(o: EditorOpts = {}) {
  if (!EDIT.on) return;
  edFlushText();
  edSetTool(null);
  edSelect(-1);
  EDIT.on = false;
  EDIT.drag = null;
  EDIT.hover = null;
  $("editor").hidden = true;
  $("hud").classList.remove("editing");
  const overlay = EDIT.ov;
  if (overlay) scene.remove(overlay);
  edCloseModal();
  TIME.h = EDIT.savedTime;
  AREAS.cur = EDIT.area?.id ?? AREAS.cur;
  AREAS.save(true);
  if (o.walkHere && G.started) {
    const C = EDIT.cam;
    teleportParty(C.tx, C.tz, player.face);
  }
  for (const c of PARTY) pushOut(c, c.r || 0.34, c.y + 0.3, c.y + 1.55); // in case something was built on top of us
  fixPartyY();
  CAM.tgt.set(player.x, player.smoothY + 1, player.z);
  if (EDIT.fromTitle) {
    CAM.intro = true;
    $("intro").classList.remove("gone");
    $("hud").classList.add("off");
  }
  renderer.domElement.focus?.({ preventScroll: true });
}
