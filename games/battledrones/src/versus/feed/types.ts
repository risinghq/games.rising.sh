import type { Controller } from "../../game/controller";
import type { AbortReason } from "../../game/GameScene";
import type { MutatorId } from "../../sim/rules";
import type { Faction } from "../../sim/types";

/** What duelSetup (src/game/mode.ts) points the match at. */
export interface DuelSetupConfig {
  mapId: string;
  mutators: MutatorId[];
  local: Faction;
}

/** What the feed needs of the scene: GameScene, or a stand-in in tests. */
export interface DuelScene {
  readonly ctrl: Controller;
  /** End with no result (GameScene.abort). */
  abort(reason: AbortReason, info?: string): void;
  /** Show the end screen now if the finale is playing ("Resign and leave"). */
  skipFinale(): void;
}
