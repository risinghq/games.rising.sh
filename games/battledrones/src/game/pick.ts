import { BUILDINGS, UNITS } from "../sim/balance";
import type { Building, Unit, World } from "../sim/types";
import { domainOf } from "../sim/world";
import { PLAYER, type TapHit } from "../core/controller";
import type { EntityRenderer } from "./render/entities";
import type { CameraRig } from "./three/camera";

export interface PickScene {
  rig: CameraRig;
  world: World;
  entities: EntityRenderer;
  /** May the local player see this entity (fog, concealment)? */
  seen(id: number): boolean;
  unitVisible(u: Unit): boolean;
}

/**
 * What's under a screen point: the nearest drawn unit (aircraft where they
 * fly, not their shadow), else the building whose 3D bulk covers the point,
 * else the ground.
 */
export function pickAt(scene: PickScene, sx: number, sy: number): TapHit {
  const unit = pickUnit(scene, sx, sy);
  if (unit) return unit.hit;
  return pickBuilding(scene, sx, sy) ?? { kind: "ground" };
}

function pickUnit(
  scene: PickScene,
  sx: number,
  sy: number,
): { hit: TapHit } | null {
  const { rig, world, entities } = scene;
  let best: TapHit | null = null;
  let bestD = Infinity;
  for (const u of world.units.values()) {
    // (a concealed Sniper Team can't be tapped, even before the renderer hides it)
    if (u.faction !== PLAYER && (!scene.seen(u.id) || !scene.unitVisible(u)))
      continue;
    const p = entities.pos(u.id);
    if (!p) continue;
    const s = rig.project(p.x, p.y, (p.h + p.top) / 2);
    const r = Math.max(
      24,
      (UNITS[u.kind].radius * 1.15) / rig.worldPerPx(p.x, p.y),
    );
    const d = Math.hypot(s.x - sx, s.y - sy);
    if (d < r && d < bestD) {
      bestD = d;
      best =
        u.faction === PLAYER
          ? { kind: "ownUnit", id: u.id }
          : { kind: "enemy", id: u.id, targetsAir: domainOf(u) === "air" };
    }
  }
  return best && { hit: best };
}

function pickBuilding(scene: PickScene, sx: number, sy: number): TapHit | null {
  const { rig, world, entities } = scene;
  let best: TapHit | null = null;
  let bestD = Infinity;
  for (const b of world.buildings.values()) {
    if (b.faction !== PLAYER && !scene.seen(b.id)) continue;
    const p = entities.pos(b.id);
    if (!p) continue;
    const base = p.h - 0.4;
    const box = screenBulk(rig, b, base, p.top);
    if (sx < box.x0 || sx > box.x1 || sy < box.y0 || sy > box.y1) continue;
    const s = rig.project(p.x, p.y, base);
    const d = Math.hypot(s.x - sx, s.y - sy);
    if (d < bestD) {
      bestD = d;
      best =
        b.faction === PLAYER
          ? { kind: "ownBuilding", id: b.id }
          : { kind: "enemy", id: b.id, targetsAir: false };
    }
  }
  return best;
}

/** The screen box around a building's footprint, from its base up to a little over half its size. */
function screenBulk(
  rig: CameraRig,
  b: Building,
  base: number,
  top: number,
): { x0: number; y0: number; x1: number; y1: number } {
  const size = BUILDINGS[b.kind].size;
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const [dx, dy] of [
    [0, 0],
    [size, 0],
    [0, size],
    [size, size],
  ] as [number, number][])
    for (const h of [base, base + Math.min(top - base, size * 0.55)]) {
      const s = rig.project(b.tx + dx, b.ty + dy, h);
      box.x0 = Math.min(box.x0, s.x);
      box.y0 = Math.min(box.y0, s.y);
      box.x1 = Math.max(box.x1, s.x);
      box.y1 = Math.max(box.y1, s.y);
    }
  return box;
}
