// What the Goliath AI knows, for other planners, tests and tools.
import { TICK_RATE, UNITS } from "../../balance";
import { isVisible, knownBuildings } from "../../fog";
import { type Faction, type World } from "../../types";
import type { AiState } from "../commander";
import { kbCentre } from "./measures";
import { memos, type P, type Plan } from "./memory";

/**
 * Enemy Gantries known to have a Goliath on the cradle (public: the build
 * shows on the model, GOLIATH.md), and how far along each is.
 */
export function enemyGantryBuilds(
  w: World,
  faction: Faction,
): { id: number; x: number; y: number; progress: number }[] {
  const out: { id: number; x: number; y: number; progress: number }[] = [];
  for (const kb of knownBuildings(w, faction)) {
    if (kb.kind !== "gantry") continue;
    const head = w.buildings.get(kb.id)?.queue[0];
    if (!head || head.kind !== "goliath") continue;
    const total = UNITS.goliath.buildTime * TICK_RATE;
    const c = kbCentre(kb);
    out.push({
      id: kb.id,
      x: c.x,
      y: c.y,
      progress: 1 - head.remaining / total,
    });
  }
  return out;
}

/** Is the enemy HQ known to be gone (its spot seen empty)? Then its Goliaths are what's left to beat. */
export function enemyHqGone(
  w: World,
  faction: Faction,
  enemyHqGuess: P,
): boolean {
  if (knownBuildings(w, faction).some((kb) => kb.kind === "hq")) return false;
  return isVisible(
    w,
    faction,
    Math.floor(enemyHqGuess.x),
    Math.floor(enemyHqGuess.y),
  );
}

/** The Goliath plans' phases (tests and tools). */
export function goliathPhases(s: AiState): Map<number, string> {
  const m = memos.get(s);
  return new Map(
    [...(m?.plans ?? new Map<number, Plan>())].map(([id, p]) => [id, p.phase]),
  );
}

/** A Goliath's site as the plan sees it (tests and tools). */
export function goliathSite(
  s: AiState,
  id: number,
): { kind: string; x: number; y: number; lift: boolean } | null {
  const site = memos.get(s)?.plans.get(id)?.site;
  return site
    ? { kind: site.kind, x: site.at.x, y: site.at.y, lift: site.lift }
    : null;
}
