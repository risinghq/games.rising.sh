// ---- kind registry and the words that name a kind ----------------------------------------------
import type { EditorKind } from "../types.js";

export const AK: Record<string, EditorKind> = {};

// For an object whose kind the parser already accepted.
export function registeredKind(name: string): EditorKind {
  const kind = AK[name];
  if (!kind) throw new Error(`Unregistered kind: ${name}`);
  return kind;
}
// Spellings that stand for a kind: "cottage" is a house, "orchard" a grove.
export const AKA: Record<string, string> = {
  houses: "house",
  cottage: "house",
  building: "house",
  trees: "tree",
  bushes: "bush",
  rocks: "rock",
  stone: "rock",
  boulder: "rock",
  chicken: "chickens",
  hen: "chickens",
  hens: "chickens",
  duck: "ducks",
  bat: "bats",
  cats: "cat",
  person: "npc",
  villager: "npc",
  folk: "npc",
  lamp: "lamppost",
  lantern: "lamppost",
  fire: "campfire",
  bonfire: "campfire",
  forest: "grove",
  wood: "grove",
  woods: "grove",
  orchard: "grove",
  road: "path",
  track: "path",
  hedge: "hedgerow",
  drystone: "wall",
  level: "flatten",
  lake: "pond",
  pool: "pond",
  mushroom: "mushrooms",
  toadstools: "mushrooms",
  flower: "flowers",
  candle: "candles",
  zone: "gloam",
  enemies: "gloam",
  grave: "gravestone",
  notice: "noticeboard",
  barrels: "barrel",
  crates: "crate",
  stall: "stall",
  market: "stall",
};
