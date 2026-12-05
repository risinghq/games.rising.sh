// ---- the editor panels: one-time setup ---------------------------------------------------------
import * as THREE from "three";
import { $ } from "../../ui/shared.js";
import type { EditorUi } from "../types_state.js";
import { EDIT } from "../types_state.js";
import {
  DOT_HEIGHT_SEGMENTS,
  DOT_RADIUS,
  DOT_WIDTH_SEGMENTS,
  MARK_RADIUS,
  edBuildMaterials,
} from "./materials.js";
import { edBuildPalette, edWirePaletteSearch } from "./palette.js";
import { edWireTopBar } from "./top_bar.js";
import { edWireTextArea } from "./text_editor.js";
import { edWireTouchControls } from "./touch.js";
import { edDownloads } from "../dialogs/export.js";

export function initPanels() {
  if (EDIT.ui) return;
  edDownloads();
  EDIT.ov = new THREE.Group();
  EDIT.ov.name = "editor-overlay";
  EDIT.mats = edBuildMaterials();
  EDIT.dotGeo = new THREE.SphereGeometry(
    DOT_RADIUS,
    DOT_WIDTH_SEGMENTS,
    DOT_HEIGHT_SEGMENTS,
  );
  EDIT.markGeo = new THREE.OctahedronGeometry(MARK_RADIUS, 0);
  const ui = (EDIT.ui = edCollectPanels());
  edBuildPalette($("edPalList"));
  edWirePaletteSearch($("edPalList"));
  edWireTopBar(ui);
  edWireTextArea(ui);
  edWireTouchControls(ui);
}

function edCollectPanels(): EditorUi {
  return {
    bar: $("edBar"),
    pal: $("edPal"),
    insp: $("edInsp"),
    ta: $("edText") as HTMLTextAreaElement,
    hl: $("edHl"),
    gut: $("edGut"),
    errs: $("edErrs"),
    hint: $("edHint"),
    areaSel: $("edArea") as HTMLSelectElement,
    tip: $("edTip"),
    coord: $("edCoord"),
    keys: $("edKeys"),
    fab: $("edFab"),
  };
}
