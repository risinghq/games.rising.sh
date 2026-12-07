import type { RulesSceneState } from "../dialog/types.js";

// The cutscene that is playing, if any. `cutscene()` in ./cutscene.js owns the writes.
export const SCENE: RulesSceneState = {
  active: false,
  name: "",
  movers: [],
  skip: false,
};
