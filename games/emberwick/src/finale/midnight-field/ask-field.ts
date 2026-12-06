import { V3 } from "../../core/shared.js";
import { SU } from "../../core/materials/pattern-ids-uniforms.js";
import { SITES } from "../../regions/region-types-paths.js";
import { player } from "../../chars/population/placement.js";
import { INPUT } from "../../systems/input/state.js";
import { G } from "../../state.js";
import { choose, say } from "../../dialog/dialogue.js";
import { cutscene } from "../../dialog/cutscene.js";
import type { StoryFire } from "../../story/types-and-helpers.js";
import { EL } from "../../story/types-and-helpers.js";
import { STORY } from "../../world/shared-types-helpers.js";
import { sceneField } from "./scene-field.js";

const FIELD_STEP_BACK_DISTANCE = 5.6;

export async function askField(): Promise<void> {
  STORY.lastFieldAsk = SU.uTime.value;
  let go = false;
  await cutscene(
    "fieldAsk",
    async () => {
      await say(
        "nar",
        `Thom is waiting beside the unlit bonfire, with the whole village around him and lanterns in their hands. Once you join him there, the night will end, one way or another.`,
      );
      if (G.sparks.length < 7)
        await say(
          EL(),
          `You carry ${G.sparks.length} sparks. Whatever we choose, more would help. But the choice is yours.`,
        );
      const i: number = await choose(["Walk out among them.", "Not yet."]);
      go = i === 0;
    },
    { noBars: true },
  );
  if (go) sceneField();
  else stepBackIntoCrowd();
}

// A few steps back from the bonfire along the line to the player.
function stepBackIntoCrowd(): void {
  const bonfire: StoryFire = SITES.bonfire,
    dx = player.x - bonfire.x,
    dz = player.z - bonfire.z,
    d = Math.hypot(dx, dz) || 1;
  INPUT.target = new V3(
    bonfire.x + (dx / d) * FIELD_STEP_BACK_DISTANCE,
    player.y,
    bonfire.z + (dz / d) * FIELD_STEP_BACK_DISTANCE,
  );
}
