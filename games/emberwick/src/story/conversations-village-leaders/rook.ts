// ---- village leaders: Captain Rook ----------------------------------------------------------------
import { G, giveSpark, q, qSet } from "../../state.js";
import { say } from "../../dialog/dialogue.js";
import type {
  StoryCharacter,
  StoryConversation,
} from "../types-and-helpers.js";
import { BR } from "../types-and-helpers.js";
import { oneOf } from "../conversation-primitives.js";
import {
  MAIN_STAGE_FORGE_FIRE,
  MAIN_STAGE_HARVEST_EVE,
  MAIN_STAGE_LONG_FIELD,
  MAIN_STAGE_WEST_ROAD,
  WATCH_BEACONS_LIT,
  WATCH_LIGHTING_BEACONS,
  WATCH_SPARK_GIVEN,
  WATCH_STARTED,
} from "./stages.js";
import { sceneWatchStart } from "../../scenes/north-watch.js";
import { ENDLINES } from "../../finale/epilogue.js";

async function rookGivesBeaconSpark(c: StoryCharacter): Promise<void> {
  await say(
    c,
    `Four beacons. I can see the Heath from here, and the ridge, and the meadow. Like the old days.`,
  );
  await say(
    c,
    `I don't hand these out. Hilda says it's a custom. I say it's a soft custom. Here.`,
  );
  giveSpark("rook", "Captain Rook");
  qSet("watch", WATCH_SPARK_GIVEN);
  await say(
    c,
    `If your fire ever goes out, come to mine. …Don't tell anyone I said that.`,
  );
}

async function rookOnTheTroll(c: StoryCharacter): Promise<void> {
  G.flags.rookTroll = true;
  await say(
    c,
    `The troll guards the pass? Has guarded it for three hundred years? And nobody told the watch?`,
  );
  await say(BR(), `To be fair, you'd have tried to arrest him.`);
  await say(c, `…I would have tried to arrest him.`);
}

function rookIdleLines(m: number, w: number): string[] {
  if (m === MAIN_STAGE_HARVEST_EVE)
    return [
      `Evening. Keep your companions close after dark.`,
      `Quiet patrol. Lost goats, loud bards. The usual.`,
    ];
  if (m < MAIN_STAGE_FORGE_FIRE)
    return [
      `If that troll's got the stone I'll have it back if I have to pull it out of his teeth.`,
      `Footprints the size of washtubs, all up the cave road. You tell me that's not a troll.`,
    ];
  if (m === MAIN_STAGE_FORGE_FIRE)
    return [`Hilda. Forge. Now. You want fire with teeth before dark.`];
  if (w === WATCH_LIGHTING_BEACONS)
    return [
      `Four beacons, four hills. The Heath by the fen, the Meadow over the river, the Gloamridge east of the wood and the Westridge on the downs.`,
    ];
  return [
    `They come down off the mountain in threes and fours. If they get past me, they get to the Long Field.`,
    `Keep your lantern full. They go for the light first.`,
  ];
}

export function talkRook(c: StoryCharacter): StoryConversation | null {
  const m = q("main"),
    w = q("watch");
  if (G.ending) return async () => oneOf(c, ENDLINES.rook());
  if (
    m >= MAIN_STAGE_WEST_ROAD &&
    m < MAIN_STAGE_LONG_FIELD &&
    w <= WATCH_STARTED
  )
    return () => sceneWatchStart();
  if (w === WATCH_BEACONS_LIT) return () => rookGivesBeaconSpark(c);
  return async () => {
    if (G.flags.trollAwake && !G.flags.rookTroll && m >= MAIN_STAGE_WEST_ROAD)
      return rookOnTheTroll(c);
    await oneOf(c, rookIdleLines(m, w));
  };
}
