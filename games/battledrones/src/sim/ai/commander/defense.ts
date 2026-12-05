import { UNITS } from "../../balance";
import type { Command, Faction, World } from "../../types";
import { canGetWithin, dist, moveClassOf } from "../../world";
import { USELESS, effectivenessVs } from "../intel";
import {
  DEFENSE_RADIUS,
  GUARD_RADIUS,
  HOME_ALARM_VALUE,
  canHitDomain,
  idleArmy,
  value,
  type Claimed,
} from "./common";
import type { Situation } from "./situation";
import type { AiState } from "./strategy";

/** The nearest idle units that can hit and reach each of the three closest intruders, worth half as much again. */
export function answerThreats(
  w: World,
  faction: Faction,
  sit: Situation,
  used: Claimed,
): Command[] {
  const { army, threats } = sit;
  const cmds: Command[] = [];
  for (const t of threats.slice(0, 3)) {
    const wantedValue = t.value * 1.5;
    // (and can hurt it: no Sniper Team sent at a tank)
    // (and can get at it: no tank sent at a squad on an island)
    const capable = idleArmy(army, used)
      .filter(
        (u) =>
          canHitDomain(UNITS[u.kind].targets, t.domain) &&
          effectivenessVs(u.kind, UNITS[t.kind].armor, t.domain) >= USELESS &&
          canGetWithin(
            w,
            moveClassOf(u.kind),
            u.x,
            u.y,
            t.x,
            t.y,
            UNITS[u.kind].range,
          ),
      )
      .sort((a, b) => dist(a.x, a.y, t.x, t.y) - dist(b.x, b.y, t.x, t.y));
    const squad: number[] = [];
    let v = 0;
    for (const u of capable) {
      if (v >= wantedValue) break;
      squad.push(u.id);
      used.add(u.id);
      v += UNITS[u.kind].cost;
    }
    if (squad.length > 0)
      cmds.push({ type: "attack", faction, unitIds: squad, targetId: t.id });
  }
  return cmds;
}

/** A real attack on the base recalls the army: with quick-start openers an 8-unit push can land at 1:00. */
export function recallHome(
  faction: Faction,
  s: AiState,
  sit: Situation,
  used: Claimed,
): Command[] {
  const { army, hqC, raidValue, enemyHome, atHome } = sit;
  const cmds: Command[] = [];
  const homeGuard = value(
    army.filter((u) => dist(u.x, u.y, hqC.x, hqC.y) <= DEFENSE_RADIUS),
  );
  if (raidValue >= HOME_ALARM_VALUE && raidValue > homeGuard) {
    s.mode = "buildup";
    const away = army.filter(
      (u) =>
        !used.has(u.id) &&
        dist(u.x, u.y, hqC.x, hqC.y) > DEFENSE_RADIUS &&
        dist(u.x, u.y, enemyHome.x, enemyHome.y) > 8 && // about to finish the job there
        atHome.some((t) => canHitDomain(UNITS[u.kind].targets, t.domain)),
    );
    if (away.length > 0) {
      away.forEach((u) => used.add(u.id));
      cmds.push({
        type: "attackMove",
        faction,
        unitIds: away.map((u) => u.id),
        x: hqC.x,
        y: hqC.y,
      });
    }
  }
  return cmds;
}

/** Share of the army's value that holds the mining line. */
export const guardShare = (s: AiState): number =>
  s.mode === "assault" ? 0.15 : 0.35;

/** A share of the army holds the mining line. */
export function guardEconomy(
  faction: Faction,
  s: AiState,
  sit: Situation,
  used: Claimed,
): Command[] {
  const { army, armyValue, guardPoint } = sit;
  const cmds: Command[] = [];
  const share = guardShare(s);
  const guardValue = value(
    army.filter(
      (u) => dist(u.x, u.y, guardPoint.x, guardPoint.y) <= GUARD_RADIUS,
    ),
  );
  if (guardValue < share * armyValue) {
    let need = share * armyValue - guardValue;
    const recruits = idleArmy(army, used)
      .filter(
        (u) =>
          u.kind !== "mortar" &&
          dist(u.x, u.y, guardPoint.x, guardPoint.y) > GUARD_RADIUS,
      )
      .sort(
        (a, b) =>
          dist(a.x, a.y, guardPoint.x, guardPoint.y) -
          dist(b.x, b.y, guardPoint.x, guardPoint.y),
      );
    const squad: number[] = [];
    for (const u of recruits) {
      if (need <= 0) break;
      squad.push(u.id);
      used.add(u.id);
      need -= UNITS[u.kind].cost;
    }
    if (squad.length > 0)
      cmds.push({
        type: "attackMove",
        faction,
        unitIds: squad,
        x: guardPoint.x,
        y: guardPoint.y,
      });
  }
  return cmds;
}
