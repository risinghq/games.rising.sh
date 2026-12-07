// ---- every frame ----------------------------------------------------------------------------------------------------------------
import type * as THREE from "three";
import { renderer } from "../registry/scene.js";
import { UI } from "../registry/ui.js";
import { fnum } from "../areas/text/write.js";
import { AREAS } from "../areas/runtime/area-registry/registry.js";
import { EDIT, type EditorTool, type EditorUi } from "./types-state.js";
import { edGround, edPick } from "./camera-pick.js";
import { edRebuildOv } from "./overlay/rebuild.js";
import { edGhostMove } from "./ghost.js";
import { edSnap } from "./objects/index.js";
import { edSnapW } from "./input/drag.js";
import { edHoverTip } from "./panels/hint.js";

type Ground = ReturnType<typeof edGround>;

// where the mouse is, in the area's own numbers (handy when writing the text by hand)
function showCoord(ui: EditorUi, gp: Ground) {
  const a = EDIT.area;
  const cs = gp
    ? a && a.hdr
      ? `at ${fnum(edSnap(gp.x - a.hdr.x), 2)}, ${fnum(edSnap(gp.z - a.hdr.z), 2)}`
      : `${Math.round(gp.x)}, ${Math.round(gp.z)} in the valley`
    : "";
  if (cs !== EDIT.coordS) {
    EDIT.coordS = cs;
    ui.coord.textContent = cs;
  }
}

function followTool(tool: EditorTool, p: Ground) {
  if (p) {
    if (tool.multi) {
      tool.cur = p;
      if (tool.pts.length) edRebuildOv();
    } else edGhostMove({ x: edSnapW(p.x, "x"), z: edSnapW(p.z, "z") });
  }
  if (EDIT.hover) {
    EDIT.hover = null;
    edRebuildOv();
  }
}

// the mouse resting for 1.5 s drops the hover; a moving mouse picks what is under it
function followHover(ui: EditorUi, now: number) {
  const still = now - EDIT.mT;
  if (still > 1500) {
    if (EDIT.hover) dropHover();
  } else if (still < 1500) pickHover(ui);
}

function dropHover() {
  EDIT.hover = null;
  edHoverTip(null);
  edRebuildOv();
}

function pickHover(ui: EditorUi) {
  const p = edPick(EDIT.mx, EDIT.my),
    h = p && p.h ? p.h : null;
  renderer.domElement.style.cursor =
    p && (p.pin || p.point !== undefined || p.h) ? "grab" : "";
  if (h !== EDIT.hover) {
    EDIT.hover = h;
    edRebuildOv();
    edHoverTip(h);
  } else if (h) {
    ui.tip.style.left = Math.min(innerWidth - 240, EDIT.mx + 16) + "px";
    ui.tip.style.top = EDIT.my + 14 + "px";
  }
}

function warnUnsaved() {
  if (!AREAS.saveErr || EDIT.saveWarned) return;
  EDIT.saveWarned = true;
  UI.toast(
    "Not saved",
    "This browser won’t let the game store your areas. Use Export to keep a copy.",
    "info",
    6,
  );
}

export function updateEditor(dt: number, t: number) {
  const ui = EDIT.ui;
  if (!ui) return;
  const now = performance.now();
  if (!EDIT.drag && now - EDIT.pickT > 90 && EDIT.mx >= 0) {
    EDIT.pickT = now;
    const gp = edGround(EDIT.mx, EDIT.my);
    showCoord(ui, gp);
    if (EDIT.tool) followTool(EDIT.tool, gp);
    else followHover(ui, now);
  }
  if (EDIT.ver !== AREAS.version && !EDIT.drag) edRebuildOv();
  if (EDIT.selMesh)
    (EDIT.selMesh.material as THREE.MeshBasicMaterial).opacity =
      0.75 + Math.sin(t * 5) * 0.2;
  if (EDIT.pinGem) EDIT.pinGem.rotation.y += dt * 1.2;
  warnUnsaved();
}
