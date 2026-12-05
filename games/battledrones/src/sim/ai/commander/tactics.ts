import type { Command, Faction, Unit, World } from "../../types";
import { airliftHolds, planAirlift } from "../airlift";
import { condorHolds, planCondor } from "../condor";
import {
  goliathHolds,
  huntGoliaths,
  liftCondors,
  planGoliaths,
} from "../goliath";
import { planMenders } from "../menders";
import { objectiveHolds, planObjectives } from "../objectives";
import { dodgingUnits, planCalldowns } from "../powers";
import { planSalvage } from "../salvage";
import { veteranRetreats } from "../veterans";
import { HOME_ALARM_VALUE, towardEnemy } from "./common";
import { answerThreats, guardEconomy, guardShare, recallHome } from "./defense";
import { planLastStand, planOffence } from "./offence";
import type { Situation } from "./situation";
import type { AiState } from "./strategy";

/**
 * Orders the army. Each step claims the units it orders (`used`), so a later
 * step only sees what earlier ones left idle: defence first, then the
 * Goliaths, drops and objectives, then the offence the mode calls for.
 */
export function planTactics(
  w: World,
  faction: Faction,
  s: AiState,
  sit: Situation,
  posture: { raiders: Unit[]; assaultAt: number },
): Command[] {
  const {
    army,
    myBuildings,
    harvesters,
    mine,
    goliaths,
    hq,
    hqC,
    enemyHqPos,
    seen,
    threatened,
    guardPoint,
    threats,
    armyValue,
    raidValue,
    airlifts,
  } = sit;
  const cmds: Command[] = [];
  const used = new Set<number>(dodgingUnits(w, s)); // units running from a reticle stay put
  // squads walking up a Condor's ramp, or dropped on a raid, follow the drop plan (ai/condor.ts)
  for (const id of condorHolds(w, s)) used.add(id);
  for (const id of airliftHolds(w, s)) used.add(id);

  cmds.push(...veteranRetreats(faction, army, hqC, used, w));
  // Menders follow whoever needs them and come home when nobody does (ai/menders.ts; our Goliaths first)
  cmds.push(
    ...planMenders(
      faction,
      army,
      myBuildings,
      used,
      hqC,
      enemyHqPos,
      goliaths,
      w,
    ),
  );
  cmds.push(...answerThreats(w, faction, sit, used));
  cmds.push(...recallHome(faction, s, sit, used));

  // Goliaths: ours dig in, hold, move on, lift, walk with a wave; theirs are hunted (ai/goliath.ts)
  // (escorts and strikes already under way stay on task)
  for (const id of goliathHolds(w, s)) used.add(id);
  const staging = towardEnemy(w, hqC, 9, enemyHqPos);
  cmds.push(
    ...planGoliaths(w, faction, s, {
      army,
      used,
      hqC,
      enemyHqPos,
      seen,
      mode: s.mode,
      threatened,
      staging,
      guardPoint,
      hasHq: !!hq,
    }),
  );
  cmds.push(
    ...huntGoliaths(w, faction, s, {
      army,
      used,
      seen,
      enemyHqPos,
      mode: s.mode,
      threatened,
    }),
  );

  // Uplink garrisons, capture squads and crate runners stay on task (ai/objectives.ts)
  for (const id of objectiveHolds(w, faction, s)) used.add(id);

  // Condor drops on the enemy's harvesters (ai/condor.ts)
  // (two cheap squads picked before the guard takes its share: the drop is a deliberate commitment)
  // (island relays: every Condor flies the airlift instead, ai/airlift/)
  // (never a Condor on, or held for, a Goliath's lift: ai/goliath.ts)
  const skip = liftCondors(w, faction, s);
  if (airlifts)
    cmds.push(
      ...planAirlift(w, faction, s, {
        mine,
        army,
        used,
        hqC,
        seen,
        threatened,
        skip,
      }),
    );
  else
    cmds.push(
      ...planCondor(w, faction, s, { army, used, hqC, threatened, skip }),
    );

  cmds.push(...guardEconomy(faction, s, sit, used));
  cmds.push(
    ...planObjectives(w, faction, s, {
      mode: s.mode,
      hqC,
      guardPoint,
      guardNeed: guardShare(s) * armyValue,
      army,
      used,
      threatened: raidValue >= HOME_ALARM_VALUE,
      enemyHqPos,
    }),
  );
  cmds.push(...planOffence(w, faction, s, sit, posture, used));
  if (w.survival) cmds.push(...planLastStand(w, faction, sit, used));

  cmds.push(
    ...planSalvage(w, faction, {
      army,
      harvesters,
      buildings: myBuildings,
      used,
      threatened: raidValue >= HOME_ALARM_VALUE,
      assault: s.mode === "assault",
    }),
  );

  // --- 4c. commander calldowns (ai/powers.ts)
  cmds.push(
    ...planCalldowns(w, faction, s, {
      mode: s.mode,
      hqC,
      guardPoint,
      enemyHqPos,
      army,
      threats,
    }),
  );

  return cmds;
}
