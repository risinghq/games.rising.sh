import type { RulesWait } from "./types.js";
import { autoAdvanceDialogue } from "./dialogue.js";

const WAITS: RulesWait[] = [];

// Resolves after `sec` seconds of game time.
export function wait(sec: number): Promise<void> {
  return new Promise<void>((resolve) => WAITS.push({ t: sec, r: resolve }));
}

function resolveDueWaits(dt: number): void {
  for (let i = WAITS.length - 1; i >= 0; i--) {
    const pending = WAITS[i]!;
    pending.t -= dt;
    if (pending.t <= 0) {
      WAITS.splice(i, 1);
      pending.r();
    }
  }
}

export function updateWaits(dt: number): void {
  resolveDueWaits(dt);
  autoAdvanceDialogue(dt);
}
