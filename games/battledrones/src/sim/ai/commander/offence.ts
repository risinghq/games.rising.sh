import { BUILDINGS, UNITS } from "../../balance";
import { isInfantry } from "../../infantry";
import {
  earlyCallBonus,
  survivalHoldPoint,
  waveBudget,
} from "../../modes/survival";
import { bannedBy } from "../../rules";
import type {
  ArmorClass,
  Command,
  Domain,
  Faction,
  Unit,
  World,
} from "../../types";
import { nearestScrapTile } from "../../economy";
import { knownBuildings } from "../../fog";
import { dist, domainOf } from "../../world";
import { canWalk } from "../../goliath";
import { enemyGantryBuilds, enemyHqGone, threatValue } from "../goliath";
import {
  AA_COVER,
  USELESS,
  aaSources,
  aaStrengthAt,
  effectivenessVs,
} from "../intel";
import {
  STAGE_RADIUS,
  WAVE_LAUNCH,
  idleArmy,
  mirror,
  towardEnemy,
  value,
  type Claimed,
} from "./common";
import { homeOf } from "./focus";
import type { Situation } from "./situation";
import type { AiState } from "./strategy";

/** Raids in harass mode, staged waves in assault mode. */
export function planOffence(
  w: World,
  faction: Faction,
  s: AiState,
  sit: Situation,
  posture: { raiders: Unit[]; assaultAt: number },
  used: Claimed,
): Command[] {
  const { army, goliaths, seen, hqC, enemyHqPos, focus, infantryWar } = sit;
  const { raiders, assaultAt } = posture;
  const cmds: Command[] = [];
  const staging = towardEnemy(w, hqC, 9, enemyHqPos);
  if (s.mode === "harass") {
    const group = raiders.filter((u) => !used.has(u.id));
    const raid = enemyHarvestArea(
      w,
      faction,
      hqC,
      focus ? seen.filter((u) => u.faction === focus) : seen,
      focus,
    );
    const flying = group.filter((u) => UNITS[u.kind].domain === "air").length;
    // raiders don't fly into flak (seen now, or remembered): they wait for
    // the main assault instead
    if (
      flying > group.length / 2 &&
      (aaStrengthAt(aaSources(w, faction, seen), raid.x, raid.y) >= AA_COVER ||
        s.seenAA > group.length / 2)
    )
      s.mode = "buildup";
    else if (group.length >= s.strategy.harassGroup) {
      const ids = group.map((u) => u.id);
      ids.forEach((id) => used.add(id));
      if (raid.targetId !== undefined)
        cmds.push({
          type: "attack",
          faction,
          unitIds: ids,
          targetId: raid.targetId,
        });
      else
        cmds.push({
          type: "attackMove",
          faction,
          unitIds: ids,
          x: raid.x,
          y: raid.y,
        });
    }
  } else if (s.mode === "assault") {
    // staged waves: gather at a forward point, launch together
    const staged = army.filter(
      (u) =>
        !used.has(u.id) && dist(u.x, u.y, staging.x, staging.y) <= STAGE_RADIUS,
    );
    // (a Goliath waiting there to walk with the wave counts for what it can fire, ai/goliath.ts, but
    // never for more than the army staged beside it: alone it would launch empty waves every pass,
    // and the rest of the army would never be called up to the staging point)
    const goliathStaged = goliaths.reduce(
      (v, g) =>
        canWalk(g) && dist(g.x, g.y, staging.x, staging.y) <= STAGE_RADIUS
          ? v + threatValue(g)
          : v,
      0,
    );
    const stagedValue = value(staged) + Math.min(goliathStaged, value(staged));
    // Air War: fragile aircraft trickling in just feed the defences, so launch one big wave
    const airWar = bannedBy(w, "fab-plant", faction) !== null && !infantryWar;
    const launchAt = airWar
      ? assaultAt
      : Math.max(450, assaultAt * WAVE_LAUNCH);

    if (stagedValue >= launchAt) {
      const target = pickPriorityTarget(w, faction, seen, enemyHqPos, focus);
      // robot infantry still marching up (1.6–1.8 tiles/s) goes with the wave, not left for the next one
      const marching = army.filter(
        (u) =>
          isInfantry(u.kind) &&
          !used.has(u.id) &&
          u.order.type === "attackMove" &&
          dist(u.order.x, u.order.y, staging.x, staging.y) < 1 &&
          dist(u.x, u.y, staging.x, staging.y) <= 2 * STAGE_RADIUS &&
          !staged.includes(u),
      );
      launchWave(w, cmds, faction, [...staged, ...marching], target, used);
    } else {
      for (const u of idleArmy(army, used)) {
        if (dist(u.x, u.y, enemyHqPos.x, enemyHqPos.y) < 14) {
          // already deep in enemy territory: keep fighting, don't yo-yo home
          const target = pickPriorityTarget(
            w,
            faction,
            seen,
            enemyHqPos,
            focus,
          );
          launchWave(w, cmds, faction, [u], target, used);
        } else if (dist(u.x, u.y, staging.x, staging.y) > STAGE_RADIUS) {
          used.add(u.id);
          cmds.push({
            type: "attackMove",
            faction,
            unitIds: [u.id],
            x: staging.x,
            y: staging.y,
          });
        }
      }
    }
  }
  return cmds;
}

/** Last Stand: hold a line toward the incoming wave, engage the siege, call the next wave early when strong. */
export function planLastStand(
  w: World,
  faction: Faction,
  sit: Situation,
  used: Claimed,
): Command[] {
  const { army, armyValue } = sit;
  const cmds: Command[] = [];
  if (w.survival) {
    const hold = survivalHoldPoint(w, faction);
    if (hold) {
      const squad = idleArmy(army, used)
        .filter((u) =>
          hold.engage
            ? u.kind !== "mortar" || dist(u.x, u.y, hold.x, hold.y) > 7
            : true,
        )
        .filter(
          (u) =>
            dist(u.x, u.y, hold.x, hold.y) > (hold.engage ? 2 : STAGE_RADIUS),
        )
        .map((u) => u.id);
      squad.forEach((id) => used.add(id));
      if (squad.length > 0)
        cmds.push({
          type: "attackMove",
          faction,
          unitIds: squad,
          x: hold.x,
          y: hold.y,
        });
    }
    // strong enough for what's next and nothing on the field: bring it on
    if (
      earlyCallBonus(w) > 0 &&
      armyValue >= 1.8 * waveBudget(w.survival.difficulty, w.survival.wave + 1)
    )
      cmds.push({ type: "callWave", faction });
  }
  return cmds;
}

interface PriorityTarget {
  id?: number;
  x: number;
  y: number;
  domain: Domain;
  armor: ArmorClass;
}

/**
 * Harvesters first, then production buildings, then defences, then the HQ.
 * A Gantry with a Goliath on its cradle (public: GOLIATH.md) comes before
 * all of them (killed mid-build, the progress is lost); once the enemy HQ is
 * seen gone, its Goliaths are what's left to beat, so they come first; and
 * with nothing else known, the nearest Goliath beats an empty plot.
 * A free-for-all's `focus`: that rival's first; anyone's when none of its is known.
 */
function pickPriorityTarget(
  w: World,
  faction: Faction,
  seen: Unit[],
  fallback: { x: number; y: number },
  focus: Faction | null = null,
): PriorityTarget {
  if (focus) {
    const theirs = pickPriorityTarget(
      w,
      faction,
      seen.filter((u) => u.faction === focus),
      fallback,
      null,
    );
    const ownerOf = (id?: number) =>
      id === undefined
        ? null
        : ((w.units.get(id) ?? w.buildings.get(id))?.faction ??
          knownBuildings(w, faction).find((kb) => kb.id === id)?.faction ??
          null);
    if (theirs.id !== undefined && ownerOf(theirs.id) === focus) return theirs;
    const any = pickPriorityTarget(w, faction, seen, fallback, null);
    return any.id !== undefined ? any : theirs;
  }
  const building = enemyGantryBuilds(w, faction).sort(
    (a, b) =>
      dist(a.x, a.y, fallback.x, fallback.y) -
        dist(b.x, b.y, fallback.x, fallback.y) || a.id - b.id,
  )[0];
  if (building)
    return {
      id: building.id,
      x: building.x,
      y: building.y,
      domain: "ground",
      armor: "structure",
    };
  const enemyGoliaths = seen
    .filter((u) => !!u.goliath)
    .sort(
      (a, b) =>
        dist(a.x, a.y, fallback.x, fallback.y) -
          dist(b.x, b.y, fallback.x, fallback.y) || a.id - b.id,
    );
  const goliath = enemyGoliaths[0];
  const goliathTarget = (g: Unit): PriorityTarget => ({
    id: g.id,
    x: g.x,
    y: g.y,
    domain: domainOf(g),
    armor: UNITS.goliath.armor,
  });
  if (goliath && enemyHqGone(w, faction, fallback))
    return goliathTarget(goliath);
  let best: PriorityTarget | null = null;
  let bestD = Infinity;
  for (const u of seen) {
    if (u.kind !== "harvester") continue;
    const d = dist(u.x, u.y, fallback.x, fallback.y);
    if (d < bestD) {
      bestD = d;
      best = {
        id: u.id,
        x: u.x,
        y: u.y,
        domain: "ground",
        armor: UNITS.harvester.armor,
      };
    }
  }
  if (best) return best;
  const known = knownBuildings(w, faction);
  for (const kinds of [
    ["gantry", "fab-plant", "airpad", "assembly-bay", "tech-lab", "depot"],
    ["turret", "sam-site", "radar"],
    ["hq"],
  ] as const) {
    const cands = known.filter((kb) =>
      (kinds as readonly string[]).includes(kb.kind),
    );
    // by footprint centre (a top-left corner is not mirror-symmetric)
    const centre = (kb: (typeof cands)[number]) => BUILDINGS[kb.kind].size / 2;
    cands.sort(
      (a, b) =>
        dist(a.tx + centre(a), a.ty + centre(a), fallback.x, fallback.y) -
        dist(b.tx + centre(b), b.ty + centre(b), fallback.x, fallback.y),
    );
    const b = cands[0];
    if (b) {
      const size = BUILDINGS[b.kind].size;
      return {
        id: b.id,
        x: b.tx + size / 2,
        y: b.ty + size / 2,
        domain: "ground",
        armor: "structure",
      };
    }
  }
  if (goliath) return goliathTarget(goliath);
  return { x: fallback.x, y: fallback.y, domain: "ground", armor: "structure" };
}

/** Send a wave at a target: attackers attack it, the rest (and anything that can't hurt it, a Sniper Team at a building) escort. */
function launchWave(
  w: World,
  cmds: Command[],
  faction: Faction,
  units: Unit[],
  target: PriorityTarget,
  used: Set<number>,
): void {
  // a remembered building may have died out of sight: an attack on its id
  // idles the wave on the spot, so march on its last known position instead
  // (the same place either way; arriving re-sees the footprint, forgets the ghost)
  const id =
    target.id !== undefined &&
    (w.units.has(target.id) || w.buildings.has(target.id))
      ? target.id
      : undefined;
  const attackers: number[] = [];
  const escorts: number[] = [];
  for (const u of units) {
    used.add(u.id);
    if (
      id !== undefined &&
      effectivenessVs(u.kind, target.armor, target.domain) >= USELESS
    )
      attackers.push(u.id);
    else escorts.push(u.id);
  }
  if (attackers.length > 0 && id !== undefined)
    cmds.push({ type: "attack", faction, unitIds: attackers, targetId: id });
  if (escorts.length > 0)
    cmds.push({
      type: "attackMove",
      faction,
      unitIds: escorts,
      x: target.x,
      y: target.y,
    });
}

/** Where the enemy probably mines: their side's scrap, or mirror of ours. */
function enemyHarvestArea(
  w: World,
  faction: Faction,
  hqC: { x: number; y: number },
  seen: Unit[],
  focus: Faction | null = null,
): { x: number; y: number; targetId?: number } {
  // a Gantry with a Goliath on the cradle beats anything (killed mid-build, the build is lost)
  const gantry = enemyGantryBuilds(w, faction).sort(
    (a, b) =>
      dist(a.x, a.y, hqC.x, hqC.y) - dist(b.x, b.y, hqC.x, hqC.y) ||
      a.id - b.id,
  )[0];
  if (gantry) return { x: gantry.x, y: gantry.y, targetId: gantry.id };
  // a visible enemy harvester is the best target
  for (const u of seen)
    if (u.kind === "harvester") return { x: u.x, y: u.y, targetId: u.id };
  const own = nearestScrapTile(w, hqC.x, hqC.y, faction);
  // (a free-for-all: the focus rival's field, ours turned onto its corner)
  if (focus)
    return homeOf(
      w,
      faction,
      focus,
      own ? { x: own.x + 0.5, y: own.y + 0.5 } : hqC,
    );
  if (own) return mirror(w, own.x + 0.5, own.y + 0.5);
  return mirror(w, hqC.x, hqC.y);
}
