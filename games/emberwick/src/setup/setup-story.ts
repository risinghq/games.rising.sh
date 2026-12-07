// ---- setup: runs once at boot, after everything is built and everyone is spawned --------------------------------------------------
// The order matters: characters are remembered before the hats and meshes that refer to them.
import { worldMat } from "../core/materials/world-material.js";
import { WISPSPOTS } from "../regions/region-types-paths.js";
import { V } from "../village/state.js";
import { ANIMALS, CHARS } from "../chars/models/parts.js";
import { STORY, remember, storyMat } from "../world/shared-types-helpers.js";
import {
  placeOrrinInCocoon,
  spawnAdaEcho,
  spawnMotherHesk,
} from "./characters.js";
import { placeTrollHat, placeWorldHats } from "./hats.js";
import {
  buildBarrowSlab,
  buildOrrinCocoon,
  placeIsleCat,
  placeIsleToad,
} from "./story-props.js";
import {
  addStoryReveals,
  lightSquareWayfire,
  lockFires,
} from "./locks-and-reveals.js";
import { registerQuests } from "../story/quests/catalogue.js";
import { registerConversations } from "../story/conversation-registry.js";
import { addWisp } from "./fen-wisps.js";
import { buildHart } from "./hart.js";
import { setupSpots } from "./interactive-spots.js";
import { setupZones } from "./combat-zones.js";

export function setupStory(): void {
  registerQuests();
  registerConversations();
  storyMat.surf = worldMat({ rough: 0.8 });
  storyMat.free = worldMat({ rough: 0.8, layer: 0 });
  for (const c of CHARS) remember(c);
  placeOrrinInCocoon();
  spawnMotherHesk();
  spawnAdaEcho();
  placeWorldHats();
  placeTrollHat();
  buildBarrowSlab();
  buildOrrinCocoon();
  buildHart();
  for (const s of WISPSPOTS) addWisp(s.x, s.z);
  placeIsleCat();
  placeIsleToad();
  // the weaver's own cat is out on the fen, not by the fire
  STORY.homeCat = ANIMALS.find((a) => a.kind === "cat" && a.b === V.weaver);
  setupSpots();
  setupZones();
  lockFires();
  lightSquareWayfire();
  addStoryReveals();
}
