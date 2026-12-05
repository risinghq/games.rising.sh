// ============================================================================
//  MIDNIGHT — the Long Field, the Wood's coming, the choice, and the morning
// ============================================================================
import type {
  StoryBattle,
  StoryEnemy,
} from "../../world/shared-types-helpers.js";

export const FINALE: {
  ring: StoryEnemy[];
  battle: StoryBattle | null;
  resolve: (() => void) | null;
} = {
  ring: [],
  battle: null,
  resolve: null,
};
export const DARK: { k: number; to: number } = { k: 0, to: 0 };
