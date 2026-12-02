// ---- the editor panels: one-time setup ---------------------------------------------------------

function edInit() {
  if (EDIT.ui) return;
  edDownloads();
  EDIT.ov = new THREE.Group();
  EDIT.ov.name = "editor-overlay";
  EDIT.mats = edBuildMaterials();
  EDIT.dotGeo = new THREE.SphereGeometry(DOT_RADIUS, DOT_WIDTH_SEGMENTS, DOT_HEIGHT_SEGMENTS);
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
