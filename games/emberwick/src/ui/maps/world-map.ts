// ---- the world map: labels, wayfires, fast travel -------------------------------------------------
import { TAU } from "../../core/shared.js";
import { KFIRES } from "../../core/kfires.js";
import { UG } from "../../under/state.js";
import { player } from "../../registry/placement.js";
import type { ActorMapSpot } from "../shared.js";
import { MAPR, MAP_LABELS } from "../shared.js";
import { $ } from "../../core/dom.js";
import {
  MAP_COLD_FIRE_BIG,
  MAP_FOLK_DOT,
  MAP_LIT_FIRE,
  MAP_PLAYER_OUTLINE,
  mapPlayerArrow,
  mapProjector,
  mapTargetDiamond,
} from "./style.js";
import { UI } from "../../registry/ui.js";
import { G } from "../../state.js";
import { DLG } from "../../dialog/dialogue.js";
import { SCENE } from "../../registry/cutscene.js";
import { COMBAT } from "../../registry/combat.js";
import { fastTravel } from "../../scenes/lifecycle.js";
import { EDITOR } from "../../registry/editor.js";

const WORLD_MAP_SHADE = "rgba(10,8,6,0.18)";
const MAP_LABEL_FONT_SIZE = 28;
const MAP_LABEL_OUTLINE_WIDTH = 5;
const WAYFIRE_PICK_RADIUS = 7;
const TRAVEL_BLOCKED_ENEMY_RANGE = 14;

function mapIsWayfire(fire: ActorMapSpot): boolean {
  return !!(fire.wayfire || fire.beacon);
}

export function mapTravelSpots() {
  return KFIRES.filter((f) => mapIsWayfire(f) && f.lit);
}

function mapEnemyNearPlayer(): boolean {
  return COMBAT.enemies.some(
    (e: { alive: boolean; x: number; z: number }) =>
      e.alive &&
      Math.hypot(e.x - player.x, e.z - player.z) < TRAVEL_BLOCKED_ENEMY_RANGE,
  );
}

export function mapCanTravel(): boolean {
  return (
    !SCENE.active &&
    !DLG.active &&
    !COMBAT.down &&
    !UG.zone &&
    !mapEnemyNearPlayer() &&
    !G.flags.noTravel
  );
}

function mapDrawLabels(
  g: CanvasRenderingContext2D,
  project: (x: number, z: number) => [number, number],
) {
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (const [name, x, z, sizeFactor] of MAP_LABELS) {
    g.font = `700 ${Math.round(MAP_LABEL_FONT_SIZE * sizeFactor)}px "Alegreya Sans SC", sans-serif`;
    g.lineWidth = MAP_LABEL_OUTLINE_WIDTH;
    g.strokeStyle = "rgba(14,10,6,0.75)";
    g.strokeText(name, ...project(x, z));
    g.fillStyle = MAP_FOLK_DOT;
    g.fillText(name, ...project(x, z));
  }
}

// A wayfire is a disc; a lit one also gets a halo, and the hovered one grows.
function mapDrawWayfireMarkers(
  g: CanvasRenderingContext2D,
  project: (x: number, z: number) => [number, number],
) {
  for (const fire of KFIRES) {
    if (!mapIsWayfire(fire)) continue;
    const [px, py] = project(fire.x, fire.z);
    const hovered = UI.mapHoverF === fire;
    g.beginPath();
    g.arc(px, py, hovered ? 13 : fire.beacon ? 10 : 8, 0, TAU);
    g.fillStyle = fire.lit ? MAP_LIT_FIRE : MAP_COLD_FIRE_BIG;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = hovered ? "#fff4d0" : MAP_PLAYER_OUTLINE;
    g.stroke();
    if (fire.lit) {
      g.beginPath();
      g.arc(px, py, hovered ? 20 : 15, 0, TAU);
      g.strokeStyle = "rgba(255,190,90,0.45)";
      g.lineWidth = 2;
      g.stroke();
    }
  }
}

function mapHoverHint(): string {
  const hovered = UI.mapHoverF;
  if (hovered) {
    if (!hovered.lit) return `${hovered.label} · unlit`;
    return UI.canTravel()
      ? `travel to ${hovered.label}`
      : "you can’t travel right now";
  }
  return UI.travelSpots().length > 1
    ? "click a lit wayfire to travel there"
    : "kindle wayfires and beacons to travel between them";
}

export function mapDrawWorldMap() {
  const canvas = $("bigmap") as HTMLCanvasElement;
  const g = canvas.getContext("2d")!;
  const size = canvas.width;
  const project = mapProjector(size);
  g.clearRect(0, 0, size, size);
  g.drawImage(UI.mapBase!, 0, 0, size, size);
  g.fillStyle = WORLD_MAP_SHADE;
  g.fillRect(0, 0, size, size);
  EDITOR.drawAreasOnMap(g, project, MAPR.size / size, true);
  mapDrawLabels(g, project);
  mapDrawWayfireMarkers(g, project);
  const target = UI.trackTarget();
  if (target) {
    const [tx, tz] = project(target.x, target.z);
    g.save();
    g.translate(tx, tz);
    mapTargetDiamond(g, 9, 3);
    g.restore();
  }
  const [px, pz] = project(player.x, player.z);
  mapPlayerArrow(g, px, pz, 16, 9, 4, 3);
  $("mapHint").textContent = mapHoverHint();
}

// The lit or unlit wayfire nearest the pointer, if one is close enough.
export function mapPickWayfire(event: MouseEvent): ActorMapSpot | null {
  const canvas = $("bigmap") as HTMLCanvasElement;
  const rect = canvas.getBoundingClientRect();
  const metersPerPixel = MAPR.size / canvas.width;
  const x =
    MAPR.x0 +
    ((event.clientX - rect.left) / rect.width) * canvas.width * metersPerPixel;
  const z =
    MAPR.z0 +
    ((event.clientY - rect.top) / rect.height) * canvas.width * metersPerPixel;
  let nearest: ActorMapSpot | null = null;
  let nearestDistance = WAYFIRE_PICK_RADIUS;
  for (const fire of KFIRES) {
    if (!mapIsWayfire(fire)) continue;
    const distance = Math.hypot(fire.x - x, fire.z - z);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = fire;
    }
  }
  return nearest;
}

export function mapHoverWayfire(event: MouseEvent) {
  const fire = UI.mapPick(event);
  if (fire === UI.mapHoverF) return;
  UI.mapHoverF = fire;
  UI.drawBigMap();
}

export function mapClickWayfire(event: MouseEvent) {
  const fire = UI.mapPick(event);
  if (!fire || !fire.lit) return;
  if (!UI.canTravel()) {
    UI.toast(
      "Not now",
      UG.zone
        ? "Find your way back up to the open sky first."
        : "Not with the gloam this close.",
      "info",
    );
    return;
  }
  UI.closeModals();
  fastTravel(fire);
}

export function mapOpenWorldMap() {
  UI.closeModals();
  UI.paused = true;
  $("worldmap").hidden = false;
  UI.mapHoverF = null;
  UI.drawBigMap();
}
