import { UNITS } from "../../balance";
import { nearestReachableResource } from "../../economy";
import { trainableAt } from "../../goliath";
import type { Command, Faction, World } from "../../types";
import { isResource, regionAt, regionLabels, sideFrame } from "../../world";
import { goliathHarvest } from "../goliath";
import type { Situation } from "./situation";
import type { AiState } from "./strategy";

/** Keeps the harvester count up and every idle harvester mining. */
export function planHarvesters(
  w: World,
  faction: Faction,
  s: AiState,
  sit: Situation,
): Command[] {
  const {
    hq,
    f,
    myBuildings,
    harvesters,
    baseGoliath,
    hqC,
    islandMap,
    ourSide,
    diff,
  } = sit;
  const cmds: Command[] = [];
  const depots = myBuildings.filter((b) => b.kind === "depot").length;
  // (island maps: only fields on our side of the bridges; none left, no more harvesters —
  // and no search: a search for a field that isn't there floods the whole landmass)
  const fieldsLeft = !islandMap || ownFieldLeft(w, hqC, ourSide);
  const fieldFrom = (x: number, y: number) =>
    !islandMap
      ? nearestReachableResource(w, x, y, faction)
      : fieldsLeft
        ? nearestReachableResource(w, x, y, faction, ourSide)
        : null;
  // the fields our dug-in Goliaths work (ai/goliath.ts): harvesters sent out, and more built for them
  const goliathFields = goliathHarvest(w, faction, s, harvesters, () => {
    const at = fieldFrom(hqC.x, hqC.y);
    return at ? { x: at.x + 0.5, y: at.y + 0.5 } : null;
  });
  cmds.push(...goliathFields.cmds);
  const wantHarvesters = Math.max(
    1,
    s.strategy.harvesters + diff.extraHarvesters + depots + goliathFields.extra,
  );
  // (Nomads: no HQ ever — the dug-in Goliath builds them, goliath.ts trainableAt)
  const yard = hq
    ? { id: hq.id, queue: hq.queue }
    : baseGoliath && trainableAt(w, "harvester")
      ? { id: baseGoliath.id, queue: baseGoliath.goliath!.queue }
      : null;
  if (
    yard &&
    fieldsLeft &&
    harvesters.length < wantHarvesters &&
    yard.queue.length === 0 &&
    f.scrap >= UNITS.harvester.cost
  )
    cmds.push({
      type: "produce",
      faction,
      buildingId: yard.id,
      unit: "harvester",
    });
  for (const h of harvesters) {
    if (goliathFields.keep.has(h.id)) continue; // (working a Goliath's field)
    const o = h.order;
    // (a dry field sends a harvester to the nearest one it can reach: never across the bridges)
    const astray =
      islandMap && o.type === "harvest" && !ourSide(o.fieldX, o.fieldY);
    if (h.order.type !== "idle" && !astray) continue;
    const field = fieldFrom(h.x, h.y);
    if (field)
      cmds.push({
        type: "harvest",
        faction,
        unitIds: [h.id],
        x: field.x + 0.5,
        y: field.y + 0.5,
      });
    else if (astray) {
      const [dx, dy] = sideFrame(w, faction).vec(0, 3); // (just behind the HQ, in the side's frame)
      cmds.push({
        type: "move",
        faction,
        unitIds: [h.id],
        x: hqC.x + dx,
        y: hqC.y + dy,
      });
    }
  }
  return cmds;
}

/** Is any field left on our side (`ourSide`) of an island map, on the land our HQ stands (or stood) on? */
function ownFieldLeft(
  w: World,
  hqC: { x: number; y: number },
  ourSide: (tx: number, ty: number) => boolean,
): boolean {
  const home = regionAt(w, Math.floor(hqC.x), Math.floor(hqC.y), "ground");
  const labels = regionLabels(w, "ground");
  for (let i = 0; i < labels.length; i++)
    if (
      isResource(w, i) &&
      labels[i] === home &&
      ourSide(i % w.width, Math.floor(i / w.width))
    )
      return true;
  return false;
}
