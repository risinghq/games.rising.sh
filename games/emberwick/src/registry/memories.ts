import type { StoryMemory } from "../world/shared-types-helpers.js";

// Memory echoes by id. The act scenes fill it when they load.
export const MEMORIES: Record<string, StoryMemory> = {};
// The colour the light takes once the heart is held.
export const HEART_TINT = 0xffd070;
