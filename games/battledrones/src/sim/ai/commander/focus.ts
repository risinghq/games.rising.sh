import { BUILDINGS, TICK_RATE } from "../../balance";
import { isOut } from "../../combat";
import { isVisible, knownBuildings } from "../../fog";
import { QUARTER, rivalsOf, turnPoint } from "../../sides";
import type { Faction, World } from "../../types";
import { dist } from "../../world";
import { DEFENSE_RADIUS, rand } from "./common";
import type { AiState } from "./strategy";
import type { Threat } from "./threats";

/** A free-for-all's focus holds this long before it is looked at again (s), unless that side is knocked out. */
const FOCUS_SECS = 100;
/** A raid at home this big (scrap value) turns the focus on whoever sent it, for at least this long (s). */
const GRUDGE_VALUE = 400;
const GRUDGE_SECS = 70;

/**
 * Where `rival`'s base is, from ours (`origin`, where our HQ stands or stood):
 * the map is symmetric, so it is our spot turned onto their corner (a duel's:
 * the mirror image).
 */
export function homeOf(
  w: World,
  faction: Faction,
  rival: Faction,
  origin: { x: number; y: number },
): { x: number; y: number } {
  return turnPoint(
    (QUARTER[rival] - QUARTER[faction] + 4) & 3,
    w.width,
    w.height,
    origin.x,
    origin.y,
  );
}

/**
 * A free-for-all's focus: the rival this commander builds its waves, raids
 * and strikes against. A side that raids our base earns a grudge (focus on
 * it at once); otherwise the focus holds for FOCUS_SECS, then goes to the
 * rival that looks easiest: near (its base's distance from ours), and hurt
 * (its HQ's health, when we have seen it), with a seeded shuffle so four
 * commanders don't all pile onto the same one. Knocked-out sides are skipped.
 */
export function pickFocus(
  w: World,
  faction: Faction,
  s: AiState,
  origin: { x: number; y: number },
  raiders: Map<Faction, number>,
): Faction | null {
  const rivals = rivalsOf(w, faction).filter((f) => !isOut(w, f));
  if (rivals.length === 0) return null;
  let grudge: Faction | null = null;
  let worst = GRUDGE_VALUE;
  for (const f of rivals) {
    const v = raiders.get(f) ?? 0;
    if (v >= worst) {
      worst = v;
      grudge = f;
    }
  }
  if (grudge) {
    if (s.focus !== grudge) s.focusUntil = w.tick + GRUDGE_SECS * TICK_RATE;
    s.focus = grudge;
    return grudge;
  }
  if (s.focus && rivals.includes(s.focus) && w.tick < (s.focusUntil ?? 0))
    return s.focus;
  let best: Faction | null = null;
  let bestScore = Infinity;
  for (const f of rivals) {
    const home = homeOf(w, faction, f, origin);
    const hq = knownBuildings(w, faction).find(
      (kb) => kb.kind === "hq" && kb.faction === f,
    );
    const live = hq ? w.buildings.get(hq.id) : undefined;
    const health =
      live && isVisible(w, faction, hq!.tx + 1, hq!.ty + 1)
        ? live.hp / BUILDINGS.hq.hp
        : 1;
    const score =
      dist(origin.x, origin.y, home.x, home.y) * (0.6 + 0.4 * health) +
      rand(s) * 18;
    if (score < bestScore) {
      bestScore = score;
      best = f;
    }
  }
  s.focus = best;
  s.focusUntil = w.tick + FOCUS_SECS * TICK_RATE;
  return best;
}

/** A free-for-all: each rival's threat value raiding our base (within DEFENSE_RADIUS of it), for pickFocus. */
export function raidersAt(
  w: World,
  threats: readonly Threat[],
  home: { x: number; y: number },
): Map<Faction, number> {
  const out = new Map<Faction, number>();
  for (const t of threats) {
    const f = w.units.get(t.id)?.faction;
    if (!f || dist(t.x, t.y, home.x, home.y) > DEFENSE_RADIUS) continue;
    out.set(f, (out.get(f) ?? 0) + t.value);
  }
  return out;
}
