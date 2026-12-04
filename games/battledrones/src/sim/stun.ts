import type { World } from "./types";

/** Is this unit or building EMP'd right now? (No moving, firing or producing.) */
export function isStunned(w: World, id: number): boolean {
  const s = w.powers.stunned;
  return s.size > 0 && (s.get(id) ?? 0) > w.tick;
}
