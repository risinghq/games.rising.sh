// ---- the maps and menu entry points, merged into UI by 110_compose.ts ------------------------------

const ui060maps = {
  buildMap() {
    UI.mapBase = mapPaintSurface();
    UI.mapUG = mapPaintUnderground();
  },
  drawMap: mapDrawMinimap,
  openMap: mapOpenWorldMap,
  travelSpots: mapTravelSpots,
  canTravel: mapCanTravel,
  drawBigMap: mapDrawWorldMap,
  mapPick: mapPickWayfire,
  mapHover: mapHoverWayfire,
  mapClick: mapClickWayfire,
  saveCodeOf: mapSaveCodeOf,
  parseSaveCode: mapParseSaveCode,
  openSaveCode: mapOpenSaveCode,
  openMenu: mapOpenMenu,
};
