// ---- the quest catalogue, keyed by quest id (the key order is the journal order) -------------------
import { QUESTS } from "../../registry/quests.js";
import { MAIN_QUEST } from "./main.js";
import {
  BASIL_QUEST,
  CAT_QUEST,
  OVEN_QUEST,
  PUMPKINS_QUEST,
  SHRINE_QUEST,
  TOAD_QUEST,
  TROLL_QUEST,
  TUNNEL_QUEST,
  WATCH_QUEST,
} from "./side.js";

export function registerQuests(): void {
  Object.assign(QUESTS, {
    main: MAIN_QUEST,
    oven: OVEN_QUEST,
    basil: BASIL_QUEST,
    shrine: SHRINE_QUEST,
    pumpkins: PUMPKINS_QUEST,
    watch: WATCH_QUEST,
    toad: TOAD_QUEST,
    cat: CAT_QUEST,
    troll: TROLL_QUEST,
    tunnel: TUNNEL_QUEST,
  });
}
