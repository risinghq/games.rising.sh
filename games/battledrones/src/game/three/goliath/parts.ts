import type { Faction } from "../../../sim/types";
import { TEAMS } from "../model-kit";
import { addCrane, addHopper } from "./backpack";
import type { AddPart, Part } from "./kit";
import { addLegs, addPelvis, addSpikes } from "./lower-body";
import { addEyes, addFrame, addHead, addPanels, addPlates } from "./upper-body";
import { addArms, addMachineGuns, addPods } from "./weapons";

function buildParts(faction: Faction): Part[] {
  const t = TEAMS[faction];
  const out: Part[] = [];
  const add: AddPart = (joint, part, b) =>
    out.push({ joint, part, geo: b.build() });
  addLegs(t, add);
  addPelvis(t, add);
  addSpikes(add);
  addFrame(add);
  addPlates(add);
  addPanels(t, add);
  addHead(t, add);
  addEyes(add);
  addArms(t, add);
  addPods(t, add);
  addMachineGuns(add);
  addHopper(t, add);
  addCrane(add);
  return out;
}

const partsCache = new Map<Faction, Part[]>();

/** A side's meshes' geometry, built once. */
export function goliathParts(faction: Faction): Part[] {
  let p = partsCache.get(faction);
  if (!p) partsCache.set(faction, (p = buildParts(faction)));
  return p;
}
