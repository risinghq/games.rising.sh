import { TICK_RATE } from "../../balance";
import { hasGoliath } from "../../goliath";
import type { Command, Faction, Unit, World } from "../../types";
import { hqOf } from "../../world";
import { dodgeCalldowns } from "../powers";
import { planConstruction } from "./construction";
import { planHarvesters } from "./harvesting";
import { updateMode } from "./posture";
import { adaptDemand, planProduction } from "./production";
import { planScouts } from "./scouting";
import { assess } from "./situation";
import { DIFFICULTY, type AiState } from "./strategy";
import { planTactics } from "./tactics";

export * from "./strategy";
export type { Unit };

/**
 * The enemy commander. Runs a decision pass every couple of seconds and
 * returns ordinary commands — it plays by the same rules (and fog) as the
 * player. Difficulty only changes its reaction speed and income.
 */
export function tickAi(w: World, faction: Faction, s: AiState): Command[] {
  const diff = DIFFICULTY[s.difficulty];
  w.factions[faction].incomeMult = diff.incomeMult;
  // no HQ, no commander — unless a Goliath fights on (a side is beaten only once its HQ and all
  // its Goliaths are gone: GOLIATH.md); Last Stand's waves are the director's alone (not even the dodge reflex)
  if (!hqOf(w, faction) && !hasGoliath(w, faction)) return [];
  // calldown reflex: scatter from enemy reticles every tick, not just on decision passes
  const reflex = w.winner ? [] : dodgeCalldowns(w, faction, s);
  if (w.tick - s.lastDecisionTick < diff.interval * TICK_RATE || w.winner)
    return reflex;
  s.lastDecisionTick = w.tick;

  const sit = assess(w, faction, s);
  const construction = planConstruction(w, faction, s, sit);
  const production = planProduction(w, faction, s, sit, construction.wanted);
  adaptDemand(s, sit, construction.wanted);
  const posture = updateMode(w, s, sit);
  return [
    ...reflex,
    ...construction.cmds,
    ...planHarvesters(w, faction, s, sit),
    ...production,
    ...planScouts(w, faction, s, sit),
    ...planTactics(w, faction, s, sit, posture),
  ];
}
