// ---- every frame ----------------------------------------------------------------------------------------------------------------
import type * as THREE from "three";
import { renderer } from "../world/scene.js";
import { UI } from "../ui/compose.js";
import { fnum } from "../areas/text/write.js";
import { AREAS } from "../areas/runtime/area-registry/registry.js";
import { EDIT } from "./types_state.js";
import { edGround, edPick } from "./camera_pick.js";
import { edRebuildOv } from "./overlay/rebuild.js";
import { edGhostMove } from "./ghost.js";
import { edSnap } from "./objects.js";
import { edSnapW } from "./input/drag.js";
import { edHoverTip } from "./panels/hint.js";

export function updateEditor(dt: number, t: number) {
  const ui = EDIT.ui;
  if (!ui) return;
  const now = performance.now();
  if (!EDIT.drag && now - EDIT.pickT > 90 && EDIT.mx >= 0) {
    EDIT.pickT = now;
    // where the mouse is, in the area's own numbers (handy when writing the text by hand)
    const gp = edGround(EDIT.mx, EDIT.my),
      a = EDIT.area;
    const cs = gp
      ? a && a.hdr
        ? `at ${fnum(edSnap(gp.x - a.hdr.x), 2)}, ${fnum(edSnap(gp.z - a.hdr.z), 2)}`
        : `${Math.round(gp.x)}, ${Math.round(gp.z)} in the valley`
      : "";
    if (cs !== EDIT.coordS) {
      EDIT.coordS = cs;
      ui.coord.textContent = cs;
    }
    if (EDIT.tool) {
      const p = edGround(EDIT.mx, EDIT.my);
      if (p) {
        if (EDIT.tool.multi) {
          EDIT.tool.cur = p;
          if (EDIT.tool.pts.length) edRebuildOv();
        } else edGhostMove({ x: edSnapW(p.x, "x"), z: edSnapW(p.z, "z") });
      }
      if (EDIT.hover) {
        EDIT.hover = null;
        edRebuildOv();
      }
    } else if (now - EDIT.mT > 1500 && EDIT.hover) {
      EDIT.hover = null;
      edHoverTip(null);
      edRebuildOv();
    } else if (now - EDIT.mT < 1500) {
      const p = edPick(EDIT.mx, EDIT.my),
        h = p && p.h ? p.h : null;
      renderer.domElement.style.cursor = p
        ? p.pin || p.point !== undefined || p.h
          ? "grab"
          : ""
        : "";
      if (h !== EDIT.hover) {
        EDIT.hover = h;
        edRebuildOv();
        edHoverTip(h);
      } else if (h) {
        const tip = ui.tip;
        tip.style.left = Math.min(innerWidth - 240, EDIT.mx + 16) + "px";
        tip.style.top = EDIT.my + 14 + "px";
      }
    }
  }
  if (EDIT.ver !== AREAS.version && !EDIT.drag) edRebuildOv();
  if (EDIT.selMesh)
    (EDIT.selMesh.material as THREE.MeshBasicMaterial).opacity =
      0.75 + Math.sin(t * 5) * 0.2;
  if (EDIT.pinGem) EDIT.pinGem.rotation.y += dt * 1.2;
  if (AREAS.saveErr && !EDIT.saveWarned) {
    EDIT.saveWarned = true;
    UI.toast(
      "Not saved",
      "This browser won’t let the game store your areas. Use Export to keep a copy.",
      "info",
      6,
    );
  }
}
