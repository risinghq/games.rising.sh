import { COMBAT, UNITS } from "../../balance";
import { atan2 } from "../../fmath";
import { worldRandom } from "../../rand";
import type { World } from "../../types";
import {
  buildingCenter,
  hqOf,
  inBounds,
  moveClassOf,
  passable,
  spawnUnit,
  type MoveClass,
} from "../../world";
import { marching } from "./march";
import { objective, orderWaveUnit } from "./objectives";
import { attacker } from "./side";
import { waveTheme } from "./themes";
import type {
  PendingSpawn,
  SpawnSite,
  SurvivalState,
} from "../../survival-types";

/** Small reachable formation area around a site (BFS, radius 3) for one movement class. */
function formationSlots(
  w: World,
  site: SpawnSite,
  mc: MoveClass,
): { x: number; y: number }[] {
  const sx = Math.floor(site.x);
  const sy = Math.floor(site.y);
  const out: { x: number; y: number }[] = [];
  const seen = new Set<number>([sy * w.width + sx]);
  const queue = [[sx, sy] as [number, number]];
  for (let head = 0; head < queue.length && out.length < 12; head++) {
    const [cx, cy] = queue[head]!;
    out.push({ x: cx + 0.5, y: cy + 0.5 });
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (
        !inBounds(w, nx, ny) ||
        Math.abs(nx - sx) > 3 ||
        Math.abs(ny - sy) > 3
      )
        continue;
      if (nx < 1 || ny < 1 || nx > w.width - 2 || ny > w.height - 2) continue;
      if (seen.has(ny * w.width + nx) || !passable(w, nx, ny, mc)) continue;
      seen.add(ny * w.width + nx);
      queue.push([nx, ny]);
    }
  }
  return out;
}

export function spawnWaveUnit(
  w: World,
  s: SurvivalState,
  p: PendingSpawn,
): void {
  const site = s.sites[p.site] ?? s.sites[0];
  if (!site) return;
  const jx = worldRandom(w, "spawn-jx", s.spawned) - 0.5;
  const jy = worldRandom(w, "spawn-jy", s.spawned) - 0.5;
  let x: number;
  let y: number;
  const mc = moveClassOf(p.kind);
  if (mc === "air") {
    x = site.ax + jx * 2;
    y = site.ay + jy * 2;
  } else {
    // squads form up on ground they can walk (sites are tank-reachable, and foot ⊇ tracks today)
    const slots = formationSlots(w, site, mc === "foot" ? "foot" : "ground");
    const slot = slots[s.spawned % Math.max(1, slots.length)] ?? site;
    x = slot.x + jx * 0.5;
    y = slot.y + jy * 0.5;
  }
  s.spawned++;
  const u = spawnUnit(w, p.kind, attacker(s), x, y);
  if (p.rank > 0) {
    u.rank = p.rank;
    u.xp = COMBAT.rankXp[p.rank - 1]! * UNITS[p.kind].cost;
  }
  const hq = hqOf(w, s.defender);
  if (hq) {
    const c = buildingCenter(hq);
    u.facing = u.aim = atan2(c.x - x, -(c.y - y));
  }
  w.factions[attacker(s)].stats.unitsBuilt++;
  s.members.set(u.id, p.wave);
  const m = marching(s, u);
  if (m) {
    u.order = { type: "attackMove", x: m.x, y: m.y };
    return;
  }
  orderWaveUnit(u, objective(w, s, waveTheme(w, p.wave), x, y));
}
