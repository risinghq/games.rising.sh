import type * as THREE from "three";
import type { Bot, Footprint } from "./types";

/**
 * Ease a standing robot out of any vehicle's footprint: it shoulders aside
 * (squad space, `bot.px/pz`) and shuffles back when the way clears. A fallen
 * robot stays put.
 */
export function sidestep(
  bot: Bot,
  squad: THREE.Object3D,
  avoid: Footprint[],
  dt: number,
): void {
  const cy = Math.cos(squad.rotation.y);
  const sy = Math.sin(squad.rotation.y);
  let tx = 0;
  let tz = 0;
  const wx = squad.position.x + bot.slot[0] * cy + bot.slot[1] * sy;
  const wz = squad.position.z - bot.slot[0] * sy + bot.slot[1] * cy;
  for (const o of avoid) {
    const dx = wx - o.x;
    const dz = wz - o.z;
    const along = dx * o.fx + dz * o.fz;
    const across = dx * -o.fz + dz * o.fx;
    if (Math.abs(along) >= o.hl || Math.abs(across) >= o.hw) continue;
    // sideways, out of the vehicle's path (dead centre: to the side of its slot)
    const side = Math.sign(across) || Math.sign(bot.slot[0]) || 1;
    const out = side * o.hw - across;
    tx += -o.fz * out;
    tz += o.fx * out;
  }
  const k = 1 - Math.exp(-(dt / 1000) * 10);
  bot.px += (tx * cy - tz * sy - bot.px) * k;
  bot.pz += (tx * sy + tz * cy - bot.pz) * k;
}

/** How far (tiles, clamped) the ground under squad-space (lx, lz) is above the squad's own height. */
export function groundLift(
  squad: THREE.Object3D,
  lx: number,
  lz: number,
  ground: (x: number, z: number) => number,
): number {
  const cy = Math.cos(squad.rotation.y);
  const sy = Math.sin(squad.rotation.y);
  const wx = squad.position.x + lx * cy + lz * sy;
  const wz = squad.position.z - lx * sy + lz * cy;
  return Math.max(-0.2, Math.min(0.2, ground(wx, wz) - squad.position.y));
}
