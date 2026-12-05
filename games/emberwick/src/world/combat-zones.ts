import { NIGHT } from "../systems/lighting/light_pool.js";
import { G, q } from "../state.js";
import { COMBAT } from "../combat/enemy-core/state_stats.js";

// ---- where the gloam come from ------------------------------------------------------------------------------------------
export function setupZones(): void {
  const night = (): boolean =>
    NIGHT > 0.55 && q("main") >= 6 && !G.flags.woodHealed && !G.ending;
  COMBAT.zones.push(
    {
      id: "downs",
      x: -112,
      z: -38,
      r: 40,
      max: 4,
      types: ["gloamling", "gloamling", "shade"],
      when: night,
    },
    {
      id: "fen",
      x: -102,
      z: 82,
      r: 38,
      max: 3,
      types: ["gloamling"],
      when: night,
    },
    {
      id: "gloam",
      x: 100,
      z: -56,
      r: 48,
      max: 6,
      types: ["gloamling", "gloamling", "shade"],
      when: () =>
        q("main") >= 6 && !G.flags.woodHealed && !G.ending && !COMBAT.boss,
    },
    {
      id: "fields",
      x: 20,
      z: 116,
      r: 48,
      max: 2,
      types: ["gloamling"],
      when: () => night() && q("main") < 15,
    },
    {
      id: "road",
      x: 8,
      z: -50,
      r: 16,
      max: 3,
      types: ["gloamling", "gloamling", "shade"],
      when: () => night() && q("watch") !== 1 && q("watch") < 4,
    },
  );
}
