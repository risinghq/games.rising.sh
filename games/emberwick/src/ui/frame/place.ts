// ---- frame: region banners and the place label -----------------------------------------------------------------------------------
import { escH } from "../../core/shared.js";
import { UG, UGZ } from "../../under/state.js";
import { player } from "../../registry/placement.js";
import { CUT } from "../../systems/cutaway.js";
import { CAM } from "../../registry/cam.js";
import { REGION_NAMES, regionAt } from "../shared.js";
import { $ } from "../../core/dom.js";
import { UI } from "../../registry/ui.js";
import { SCENE } from "../../registry/cutscene.js";
import { AREAS } from "../../areas/runtime/area-registry/registry.js";
import { EDITOR } from "../../registry/editor.js";

const FRAME_REGION_CHECK_SECONDS = 0.5,
  FRAME_OWN_PLACE_SUBTITLE = "a place of your own";

function frameCanAnnouncePlace(): boolean {
  return !CUT.b && !SCENE.active;
}

// Checked twice a second: announces a new region, and the player's own areas by their header.
export function frameUpdateRegionBanners(dt: number) {
  UI.regionT -= dt;
  if (UI.regionT > 0 || CAM.intro) return;
  UI.regionT = FRAME_REGION_CHECK_SECONDS;
  const region = regionAt(player.x, player.z);
  if (region && region !== UI.region) {
    const previous = UI.region;
    UI.region = region;
    if (previous && frameCanAnnouncePlace() && !UI.areaIn)
      UI.showBanner(...REGION_NAMES[region]);
  }
  const area = UG.zone || EDITOR.active ? null : AREAS.at(player.x, player.z);
  if (area === UI.areaIn) return;
  UI.areaIn = area;
  const header = area?.hdr;
  if (header && frameCanAnnouncePlace())
    UI.showBanner(header.name, header.title || FRAME_OWN_PLACE_SUBTITLE);
}

function framePlaceHtml(): string {
  const zone = UG.zone && UGZ[UG.zone];
  if (zone) return `<small>Underground · ${zone.sub}</small>${zone.name}`;
  const building = CUT.b;
  if (building)
    return `<small>${escH(building.sub)} · ${building.floorNames[CUT.f]}</small>${escH(building.name)}`;
  const header = UI.areaIn?.hdr;
  if (header)
    return `<small>${escH(header.title || FRAME_OWN_PLACE_SUBTITLE)}</small>${escH(header.name)}`;
  const [name, subtitle] = REGION_NAMES[UI.region || "village"];
  return `<small>${UI.region === "village" ? "Outdoors" : subtitle}</small>${name}`;
}

export function frameUpdatePlaceLabel() {
  const html = framePlaceHtml();
  if (html === UI.lastPlace) return;
  $("place").innerHTML = html;
  UI.lastPlace = html;
}

export function frameUpdateBannerTimeout(dt: number) {
  if (UI.bannerT <= 0) return;
  UI.bannerT -= dt;
  if (UI.bannerT <= 0) $("banner").classList.remove("show");
}
