import type {
  RulesCombatState,
  RulesEnemyStats,
} from "../combat/enemy-core/types.js";

export const COMBAT: RulesCombatState = {
  enemies: [],
  down: false,
  regenT: 0,
  spawnT: 0,
  zones: [],
  hurtFx: 0,
  calm: false,
  boss: null,
  decals: [],
  kills: 0,
};

export const ENEMY: Record<string, RulesEnemyStats> &
  Record<"gloamling" | "shade", RulesEnemyStats> = {
  gloamling: {
    hp: 3,
    speed: 2.4,
    r: 0.38,
    dmg: 1,
    rate: 1.0,
    reach: 0.95,
    size: 0.42,
    h: 0.85,
  },
  shade: {
    hp: 6,
    speed: 1.85,
    r: 0.5,
    dmg: 2,
    rate: 1.7,
    reach: 1.45,
    size: 0.62,
    h: 1.25,
  },
};
