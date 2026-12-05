import { survivalStatus } from "../../sim/modes/survival";
import { TICK_RATE } from "../../sim/balance";
import type { World } from "../../sim/types";
import { buildingCenter, hqOf } from "../../sim/world";
import type { GroundGfx } from "../three/ground-gfx";

/**
 * Pulsing marker and chevrons at the edge the next (or current) wave comes
 * from. Drawn above the fog: where a wave comes from is public. `spawnedAt` is
 * the tick the last wave spawned.
 */
export function drawWaveMarker(
  g: GroundGfx,
  w: World,
  spawnedAt: number,
  now: number,
): void {
  const st = survivalStatus(w);
  // shown while the wave is announced and as it enters, not for its whole life
  if (!st?.site || (!st.warned && w.tick - spawnedAt > 15 * TICK_RATE)) return;
  const boss = (st.warned ? st.nextTheme : w.survival?.theme) === "boss";
  const col = boss ? 0xffd66e : 0xff5a4a;
  const { x, y } = st.site;
  const t = (now % 1200) / 1200;
  g.lineStyle(2.5, col, 0.9 * (1 - t)).strokeCircle(x, y, 1 + t * 2.2);
  g.lineStyle(1.5, col, 0.55).strokeCircle(x, y, 1.1);
  // chevrons marching toward the base
  const hq = hqOf(w, w.survival?.defender ?? "blue");
  if (!hq) return;
  const c = buildingCenter(hq);
  const dx = c.x - x;
  const dy = c.y - y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  for (let i = 0; i < 3; i++) {
    const k = ((i + t) / 3) * 3.2 + 1.6;
    const cx = x + ux * k;
    const cy = y + uy * k;
    const s = 0.55;
    const a = 0.85 * (1 - (i + t) / 3);
    g.lineStyle(3, col, a);
    g.lineBetween(cx - ux * s - uy * s, cy - uy * s + ux * s, cx, cy);
    g.lineBetween(cx, cy, cx - ux * s + uy * s, cy - uy * s - ux * s);
  }
}
