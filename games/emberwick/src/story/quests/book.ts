import type { StoryQuest } from "../types-and-helpers.js";

// Every quest by id. It starts empty so that state.ts can read it without importing the quests,
// which import state.ts: registerQuests() fills it at boot.
export const QUESTS: Record<string, StoryQuest> = {};
