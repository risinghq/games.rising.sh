// ---- side quests: each stage has only text and a locator, and the last one is `done` ---------------
import { q } from "../../state.js";
import type { StoryQuest } from "../types-and-helpers.js";
import {
  HILL_BEACONS,
  atC,
  atF,
  litBeaconCount,
  locateCatIsle,
  locateNearestDarkBeacon,
  locateNettle,
  locateNettleSack,
  locateStash,
  locateToadIsle,
  locateTrollFire,
  locateTrollToWake,
  locateTunnelCollapse,
} from "./locators.js";
import { MAIN_STAGE_BEFORE_MIDNIGHT } from "./main.js";

export const OVEN_QUEST: StoryQuest = {
  side: true,
  title: "A Cold Oven",
  stages: [
    {
      text: "Mira’s oven went out when she ran to the square, for the first time in twenty years. Kindle it.",
      at: atF("oven"),
    },
    {
      text: () =>
        `Mira’s oven is warm again. Go and tell her${q("main") >= MAIN_STAGE_BEFORE_MIDNIGHT ? " — she’s with everyone on the Long Field" : ""}.`,
      at: atC("mira"),
    },
    {
      text: "Mira’s oven is warm again.",
      done: true,
      log: "Mira’s oven, warm again.",
    },
  ],
};

export const BASIL_QUEST: StoryQuest = {
  side: true,
  title: "The Sleeping Knight",
  stages: [
    {
      text: "Sir Basil has slept upstairs at the Gilded Goose since noon, and his grate has gone cold. Marta wants it lit.",
      at: atF("grate_basil"),
    },
    {
      text: "The grate is lit and Sir Basil is awake. Tell Marta.",
      at: atC("marta"),
    },
    { text: "Sir Basil is awake, warm and very confused.", done: true },
  ],
};

export const SHRINE_QUEST: StoryQuest = {
  side: true,
  title: "A Light for Travellers",
  stages: [
    {
      text: "Sister Agnes asks you to carry a flame to the travellers’ shrine at the crossroads, south of the Long Field, so anyone walking home tonight has a light.",
      at: atF("shrine"),
    },
    { text: "The shrine is lit. Tell Sister Agnes.", at: atC("agnes") },
    { text: "The travellers’ shrine burns at the crossroads.", done: true },
  ],
};

export const PUMPKINS_QUEST: StoryQuest = {
  side: true,
  title: "The Three Berthas",
  stages: [
    {
      text: "Farmer Wil’s prize pumpkins are gone and Rook blames the troll. Look around Wil’s farm in the Southfields — his hearth went cold while he was out searching.",
      at: atF("hearth_farm"),
    },
    {
      text: "Wil’s hearth remembered two small thieves in very big boots. They rolled the pumpkins toward the old barn.",
      at: locateStash,
    },
    {
      text: () =>
        `The Berthas are hidden under the hay in the barn. Have a word with Pip and Nell ${q("main") >= MAIN_STAGE_BEFORE_MIDNIGHT ? "on the Long Field" : "in the village square"}.`,
      at: atC("pip"),
    },
    { text: "Tell Farmer Wil where his pumpkins are.", at: atC("wil") },
    { text: "The Three Berthas are home.", done: true },
  ],
};

export const WATCH_QUEST: StoryQuest = {
  side: true,
  title: "The North Watch",
  stages: [
    {
      text: "Captain Rook is holding the North Watch on the cave road alone. Help him.",
      at: atC("rook"),
    },
    { text: "Hold the watch until the gloam break.", at: atC("rook") },
    {
      text: () =>
        `Light the four hill beacons so the watch can see the gloam coming: ${litBeaconCount()}/${HILL_BEACONS.length} lit.`,
      at: locateNearestDarkBeacon,
    },
    { text: "All four beacons burn. Tell Captain Rook.", at: atC("rook") },
    { text: "The beacons burn on the hills.", done: true },
  ],
};

export const TOAD_QUEST: StoryQuest = {
  side: true,
  title: "Bartholomew",
  stages: [
    {
      text: "Bartholomew, Mother Hesk’s toad, is sulking on an island in the west of the fen. Send a wisp to the old stepping stones to raise them.",
      at: locateToadIsle,
    },
    { text: "Carry Bartholomew home to Mother Hesk.", at: atC("hesk") },
    { text: "Bartholomew is home, and still offended.", done: true },
  ],
};

export const CAT_QUEST: StoryQuest = {
  side: true,
  title: "There’s Always a Cat",
  stages: [
    {
      text: "Old Bess’s cat Smudge hasn’t come home. Ned the fisherman might have seen him.",
      at: atC("ned"),
    },
    {
      text: "Ned saw a cat on a little island at the end of the old boardwalk in the fen, where the planks have rotted. Wisp-stones might bridge the gap.",
      at: locateCatIsle,
    },
    { text: "Carry Smudge home to Old Bess.", at: atC("bess") },
    { text: "Smudge is home, by the fire, as if he never left.", done: true },
  ],
};

export const TROLL_QUEST: StoryQuest = {
  side: true,
  title: "The Troll Did It?",
  stages: [
    {
      text: "Everyone blames Grumblethorn the troll. His cave is up the cave road north of the village. Hear his side — gently.",
      at: locateTrollFire,
    },
    {
      text: "Grumblethorn’s fire has gone out. Trolls sleep deeper in the cold. Kindle it.",
      at: locateTrollFire,
    },
    { text: "The fire is lit. Wake Grumblethorn.", at: locateTrollToWake },
    {
      text: "Grumblethorn has guarded the high pass for three hundred years. He’ll come down at midnight.",
      done: true,
    },
  ],
};

export const TUNNEL_QUEST: StoryQuest = {
  side: true,
  title: "The North Tunnel",
  stages: [
    {
      text: "Nettle the smuggler left a sack on the far side of the north tunnel when the roof came down. A flare might shift the rubble.",
      at: locateTunnelCollapse,
    },
    { text: "The way is clear. Fetch Nettle’s sack.", at: locateNettleSack },
    {
      text: "Bring Nettle her sack. She’s in the smugglers’ den, through the Gilded Goose’s cellar.",
      at: locateNettle,
    },
    { text: "Nettle has her sack back.", done: true },
  ],
};
