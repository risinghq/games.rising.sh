// ---- the minimap: a round window that turns with the camera ----------------------------------------
import { KFIRES } from "../../core/kfires.js";
import { UG } from "../../under/state.js";
import { CHARS } from "../../chars/models/parts.js";
import type { Character } from "../../chars/character.js";
import { PARTY, player } from "../../registry/placement.js";
import { CAM } from "../../registry/cam.js";
import { MAPR } from "../shared.js";
import { $ } from "../../core/dom.js";
import {
  MAP_BOSS_DOT,
  MAP_COLD_FIRE,
  MAP_DARK_BACKGROUND,
  MAP_ENEMY_DOT,
  MAP_FOLK_DOT,
  MAP_LAND_BACKGROUND,
  MAP_LIT_FIRE,
  MAP_PARTY_DOT,
  MAP_TARGET_FILL,
  MINIMAP_REFERENCE_SIZE,
  MINIMAP_VIEW_RANGE,
  MINIMAP_ZOOM,
  mapCircle,
  mapDot,
  mapPlayerArrow,
  mapTargetDiamond,
} from "./style.js";
import { UI } from "../../registry/ui.js";
import { COMBAT } from "../../registry/combat.js";
import { EDITOR } from "../../registry/editor.js";

function mapDrawWayfires(g: CanvasRenderingContext2D) {
  for (const fire of KFIRES) {
    if (!(fire.wayfire || fire.beacon)) continue;
    if (Math.abs(fire.x - player.x) > MINIMAP_VIEW_RANGE) continue;
    if (Math.abs(fire.z - player.z) > MINIMAP_VIEW_RANGE) continue;
    mapDot(g, fire.x, fire.z, 1.3, fire.lit ? MAP_LIT_FIRE : MAP_COLD_FIRE);
  }
}

function mapDrawCharacters(g: CanvasRenderingContext2D) {
  for (const c of CHARS) {
    if (c === player || !c.root.visible || c.away) continue;
    if (Math.abs(c.x - player.x) > MINIMAP_VIEW_RANGE) continue;
    if (Math.abs(c.z - player.z) > MINIMAP_VIEW_RANGE) continue;
    const inParty = PARTY.includes(c as Character);
    mapDot(
      g,
      c.x,
      c.z,
      inParty ? 0.75 : 0.55,
      inParty ? MAP_PARTY_DOT : MAP_FOLK_DOT,
    );
  }
}

function mapDrawEnemies(g: CanvasRenderingContext2D) {
  for (const enemy of COMBAT.enemies) {
    if (!enemy.alive || !enemy.g.visible) continue;
    mapDot(
      g,
      enemy.x,
      enemy.z,
      enemy.boss ? 2.2 : 0.8,
      enemy.boss ? MAP_BOSS_DOT : MAP_ENEMY_DOT,
    );
  }
}

// A target outside the window sticks to its rim, in the direction it lies.
function mapDrawTrackedTarget(
  g: CanvasRenderingContext2D,
  windowRadius: number,
  zoom: number,
) {
  const target = UI.trackTarget();
  if (!target || !!target.ug !== !!UG.zone) return;
  const dx = target.x - player.x;
  const dz = target.z - player.z;
  const distance = Math.hypot(dx, dz);
  const rimDistance = (windowRadius - 12) / zoom;
  const shrink = distance > rimDistance ? rimDistance / distance : 1;
  g.save();
  g.translate(player.x + dx * shrink, player.z + dz * shrink);
  g.rotate(-CAM.yaw);
  mapTargetDiamond(g, 1.3, 0.4);
  g.restore();
}

// North sits on the rim of the window and moves as the camera turns.
function mapDrawNorthMarker(
  g: CanvasRenderingContext2D,
  size: number,
  scale: number,
) {
  const radius = size / 2;
  const x = radius + Math.sin(CAM.yaw) * (radius - 14);
  const y = radius - Math.cos(CAM.yaw) * (radius - 14);
  g.fillStyle = "rgba(20,17,13,0.85)";
  mapCircle(g, x, y, 11 * scale);
  g.fill();
  g.fillStyle = MAP_TARGET_FILL;
  g.font = `700 ${14 * scale}px "Alegreya Sans SC", sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("N", x, y + 1);
}

export function mapDrawMinimap() {
  const canvas = $("minimap") as HTMLCanvasElement;
  const g = canvas.getContext("2d")!;
  const size = canvas.width;
  const radius = size / 2;
  const scale = size / MINIMAP_REFERENCE_SIZE;
  const zoom = MINIMAP_ZOOM * scale;
  g.clearRect(0, 0, size, size);
  g.save();
  mapCircle(g, radius, radius, radius);
  g.clip();
  g.fillStyle = UG.zone ? MAP_DARK_BACKGROUND : MAP_LAND_BACKGROUND;
  g.fillRect(0, 0, size, size);
  g.translate(radius, radius);
  g.rotate(CAM.yaw);
  g.scale(zoom, zoom);
  g.translate(-player.x, -player.z);
  const base = UG.zone && UI.mapUG ? UI.mapUG : UI.mapBase;
  if (base) g.drawImage(base, MAPR.x0, MAPR.z0, MAPR.size, MAPR.size);
  if (!UG.zone) {
    EDITOR.drawAreasOnMap(
      g,
      (x: number, z: number): [number, number] => [x, z],
      1,
      false,
    );
    mapDrawWayfires(g);
  }
  mapDrawCharacters(g);
  mapDrawEnemies(g);
  mapDrawTrackedTarget(g, radius, zoom);
  mapPlayerArrow(g, player.x, player.z, 1.9, 1.1, 0.5, 0.35);
  g.restore();
  mapDrawNorthMarker(g, size, scale);
}
