import { BUILDINGS, UNITS } from "../balance";
import { anchoredGoliaths, hasGoliath, trainableAt } from "../goliath";
import {
  type BuildingKind,
  type Faction,
  type UnitKind,
  type World,
} from "../types";
import { hasBuilding } from "../world";
import { bannedBy } from "../rules";

/** Why this building can't be started right now (null = it can). */
export function buildingBlocker(
  w: World,
  faction: Faction,
  kind: BuildingKind,
): string | null {
  const stats = BUILDINGS[kind];
  if (kind === "hq") return "Unique";
  const banned = bannedBy(w, kind, faction);
  if (banned) return banned;
  // a Gantry builds nothing but Goliaths: banned with them
  if (kind === "gantry") {
    const noGoliaths = bannedBy(w, "goliath", faction);
    if (noGoliaths) return noGoliaths;
  }
  if (
    stats.unique &&
    (hasBuilding(w, faction, kind) ||
      w.factions[faction].pending?.kind === kind)
  )
    return "One per side";
  if (stats.requires && !stats.requires.some((k) => hasBuilding(w, faction, k)))
    return `Needs ${stats.requires.map((k) => BUILDINGS[k].name).join(" or ")}`;
  const missing = (stats.requiresAll ?? []).filter(
    (k) => !hasBuilding(w, faction, k),
  );
  if (missing.length > 0)
    return `Needs ${andList(missing.map((k) => BUILDINGS[k].name))}`;
  return null;
}

/** "A", "A and B", "A, B and C". */
const andList = (xs: string[]): string =>
  xs.length <= 1
    ? xs.join("")
    : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

/** Why this unit can't be queued right now (null = it can). An anchored Goliath stands in for an Assembly Bay. */
export function unitBlocker(
  w: World,
  faction: Faction,
  kind: UnitKind,
): string | null {
  const stats = UNITS[kind];
  const banned = bannedBy(w, kind, faction);
  if (banned) return banned;
  if (
    !hasBuilding(w, faction, stats.builtAt) &&
    !(trainableAt(w, kind) && anchoredGoliaths(w, faction).length > 0)
  )
    // (with a Goliath on the move and no HQ, which can never be built: say how to get the button back)
    return trainableAt(w, kind) &&
      hasGoliath(w, faction) &&
      stats.builtAt === "hq"
      ? "Anchor a Goliath"
      : `Needs ${BUILDINGS[stats.builtAt].name}`;
  if (stats.requires && !hasBuilding(w, faction, stats.requires))
    return `Needs ${BUILDINGS[stats.requires].name}`;
  return null;
}
