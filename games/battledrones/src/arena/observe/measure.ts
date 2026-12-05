import { TICK_RATE } from "../../sim/balance";

export const pct = (hp: number, max: number) =>
  Math.max(1, Math.round((100 * hp) / max));
export const secs = (ticks: number) =>
  Math.max(0, Math.ceil(ticks / TICK_RATE));

export function byPos<T extends { x: number; y: number; id: number }>(
  a: T,
  b: T,
): number {
  return a.y - b.y || a.x - b.x || a.id - b.id;
}
