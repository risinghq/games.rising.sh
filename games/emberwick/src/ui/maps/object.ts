// ---- the maps and menu entry points, merged into UI by assemble.ts ------------------------------
import { mapPaintSurface, mapPaintUnderground } from "./base_maps.js";
import { mapDrawMinimap } from "./minimap.js";
import {
  mapCanTravel,
  mapClickWayfire,
  mapDrawWorldMap,
  mapHoverWayfire,
  mapOpenWorldMap,
  mapPickWayfire,
  mapTravelSpots,
} from "./world_map.js";
import {
  mapOpenMenu,
  mapOpenSaveCode,
  mapParseSaveCode,
  mapSaveCodeOf,
} from "./save_code.js";
import { UI } from "../compose.js";

export const mapsUI = {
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
