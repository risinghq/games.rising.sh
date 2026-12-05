import { BUILDINGS } from "../../balance";
import type { BuildingKind, Command, Faction, World } from "../../types";
import {
  noteGantryFailed,
  noteNoRoom,
  outpostSpot,
  outpostWanted,
  wantGantry,
} from "../goliath";
import { depotSite, findPlacementSpot, nextBuilding } from "./build-order";
import { towardEnemy } from "./common";
import type { Situation } from "./situation";
import type { AiState } from "./strategy";

/** Places a ready building or starts the next one; `wanted` is the build order's next entry. */
export function planConstruction(
  w: World,
  faction: Faction,
  s: AiState,
  sit: Situation,
): { cmds: Command[]; wanted: BuildingKind | null } {
  const {
    hq,
    f,
    myBuildings,
    baseGoliath,
    armyValue,
    threatened,
    origin,
    enemyHome,
    guardPoint,
    hqC,
    enemyHqPos,
  } = sit;
  const cmds: Command[] = [];
  // (late in a match, rich and with an army: a Gantry and whatever it needs first, ai/goliath.ts)
  // (with no HQ, lost or Nomads, there's a Gantry only while a Goliath is dug in to build round)
  const gantryWanted =
    (!!hq || !!baseGoliath) &&
    wantGantry(w, faction, s, {
      armyValue,
      threatened,
      home: origin,
      enemyHome,
    });
  /** Where a building of `kind` goes: defences by the mining line, radar forward, the Gantry behind the HQ (it is big, and always seen), the rest by the HQ. */
  const anchorFor = (kind: BuildingKind) =>
    kind === "turret" || kind === "sam-site" || (kind === "depot" && !hq)
      ? guardPoint
      : kind === "radar"
        ? towardEnemy(w, hqC, 4)
        : kind === "gantry"
          ? towardEnemy(w, hqC, -5)
          : hqC;
  // (no HQ: every building goes up in a Goliath's ring, and a full ring is skipped, not started and refunded)
  let roomless = false;
  const fits = (kind: BuildingKind) => {
    const ok = !!findPlacementSpot(w, faction, kind, anchorFor(kind));
    if (!ok) roomless = true;
    return ok;
  };
  const wanted = nextBuilding(
    w,
    faction,
    myBuildings,
    s,
    gantryWanted,
    hq ? undefined : fits,
  );
  if (roomless) noteNoRoom(w, s); // (the base Goliath may move on to build more: ai/goliath.ts)
  if (f.pending?.ready) {
    const kind = f.pending.kind;
    // an outpost goes up in its Goliath's ring (ai/goliath.ts)
    let spot: { tx: number; ty: number } | null = outpostSpot(
      w,
      faction,
      s,
      kind,
      enemyHqPos,
    );
    if (!spot && kind === "depot" && hq) {
      const site = depotSite(w, faction, hqC);
      spot = site ? site.spot : findPlacementSpot(w, faction, kind, guardPoint);
    } else if (!spot)
      spot = findPlacementSpot(w, faction, kind, anchorFor(kind));
    if (spot)
      cmds.push({ type: "placeBuilding", faction, tx: spot.tx, ty: spot.ty });
    else {
      cmds.push({ type: "cancelBuilding", faction }); // nowhere to put it
      if (kind === "gantry") noteGantryFailed(w, s);
      if (!hq) noteNoRoom(w, s);
    }
  } else if (!f.pending) {
    // an outpost for a dug-in Goliath first (cheap, and few), else the base's next building
    const outpost = outpostWanted(w, faction, s, f.scrap);
    if (outpost)
      cmds.push({ type: "startBuilding", faction, building: outpost });
    else if (wanted && f.scrap >= BUILDINGS[wanted].cost) {
      // (a Gantry only with room for it: else it would go up only to be refunded)
      if (wanted === "gantry" && hq && !fits("gantry")) noteGantryFailed(w, s);
      else cmds.push({ type: "startBuilding", faction, building: wanted });
    }
  }
  return { cmds, wanted };
}
