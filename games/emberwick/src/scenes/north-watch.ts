import { SITES } from "../regions/region-types-paths.js";
import { player } from "../chars/population/placement.js";
import { q, qSet } from "../state.js";
import { say } from "../dialog/dialogue.js";
import { cutscene } from "../dialog/cutscene.js";
import { AUDIO } from "../audio/audio.js";
import { BR, EL, N } from "../story/types-and-helpers.js";
import { face } from "../world/shared-types-helpers.js";
import { STATE } from "./shared.js";

// ---- the North Watch ---------------------------------------------------------------------------------------------------
export async function sceneWatchStart(): Promise<void> {
  const r = N("rook")!;
  await cutscene("watch", async () => {
    face(r, player);
    await say(
      r,
      `You. Good. They're coming down off the mountain tonight like I've never seen. Threes and fours.`,
    );
    await say(
      r,
      `If they get past me they get to the Long Field, and the Long Field's where everyone will be at midnight. Hold the road with me. Burn anything with eyes.`,
    );
    await say(BR(), `Finally. Something to hit.`);
  });
  if (q("watch") < 0) qSet("watch", 0, { quiet: true });
  qSet("watch", 1);
  STATE.wave = {
    t: 0,
    spawned: 0,
    n: 8,
    x: SITES.watch.x - 3,
    z: SITES.watch.z - 15,
    list: [],
    zone: {
      id: "wave",
      x: SITES.watch.x - 3,
      z: SITES.watch.z - 15,
      r: 0,
      max: 0,
      inside: true,
    },
  };
  AUDIO.roar?.();
}
export async function sceneWaveDone(): Promise<void> {
  const r = N("rook")!;
  await cutscene("wavedone", async () => {
    face(r, player);
    await say(r, `…Not bad, for a lantern-carrier.`);
    await say(
      r,
      `There are four beacons on the hills round the vale: the Heath, the Meadow, the Gloamridge and the Westridge. In the old days they were lit every Harvest Night, so the watch could see the cold coming.`,
    );
    await say(
      r,
      `Nobody's bothered in twenty years. Light them, and I'll see them coming from here. Then I'll owe you.`,
    );
    await say(EL(), `Lit beacons are wayfires too. They would carry us home.`);
  });
  qSet("watch", 2);
}
