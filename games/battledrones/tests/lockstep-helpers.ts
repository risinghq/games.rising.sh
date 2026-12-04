import { expect } from "vitest";
import type { OutFrame } from "../src/link/transport";
import type { Lockstep } from "../src/versus/lockstep";

export const MAP = { width: 56, height: 56 };

/** Every frame list a lockstep hands out: at most K frames, keys ascending, each frame within capacity. */
export function checkList(ls: Lockstep, frames: readonly OutFrame[]): void {
  expect(frames.length).toBeGreaterThan(0);
  expect(frames.length).toBeLessThanOrEqual(ls.segmentsMax);
  frames.forEach((f, i) => {
    expect(f.nbits).toBeLessThanOrEqual(ls.capacity);
    if (i > 0) expect(f.key).toBeGreaterThan(frames[i - 1]!.key);
  });
}
