import { G } from "../state.js";
import { MAGIC } from "../core/magic-config.js";
import { updateFires } from "./fire/index.js";
import { updateLantern } from "./lantern.js";
import { updateDrawing } from "./fire/kindling.js";
import { updateWisps } from "./spells.js";
import { updateRings } from "./effects.js";
import { updateStones, updateThorns } from "./magic-world.js";
import { updateReveal } from "./reveal-and-memories.js";

// ---- per-frame --------------------------------------------------------------------------------------------------------------
export function updateMagic(dt: number, t: number): void {
  for (const k in MAGIC.cd) {
    const cd = MAGIC.cd[k]!;
    if (cd > 0) MAGIC.cd[k] = cd - dt;
  }
  updateLantern(dt, t);
  updateDrawing(dt);
  updateWisps(dt, t);
  updateRings(dt);
  updateFires(dt, t);
  updateStones(dt);
  updateThorns(dt);
  updateReveal(dt);
  // a lantern that runs dry slowly gathers a spark or two of its own
  if (G.flags.lantern && G.flame < 2) G.flame = Math.min(2, G.flame + dt / 9);
}
