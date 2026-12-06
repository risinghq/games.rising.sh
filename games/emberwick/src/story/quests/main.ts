// ---- the main quest: The Long Night ---------------------------------------------------------------
// A stage is { short, text, log (what the journal remembers once you move on), at() -> point }.
import { LAMPS, SITES } from "../../regions/region-types-paths.js";
import { G, SPARK_TOTAL } from "../../state.js";
import type { StoryQuest } from "../types-and-helpers.js";
import {
  atC,
  atF,
  atPellTower,
  locateBarrowExit,
  locateBarrowTomb,
  locateEmptyCradle,
  locateForge,
  locateGloamwoodPath,
  locateHollowBrazier,
  locateKindlingStones,
  locateLongField,
  locateLongFieldBonfire,
  locateNearestWisp,
} from "./locators.js";

// From this stage on, the village has gathered on the Long Field.
export const MAIN_STAGE_BEFORE_MIDNIGHT = 14;

export const MAIN_QUEST: StoryQuest = {
  title: "The Long Night",
  stages: [
    {
      short: "Harvest Eve",
      text: "The Harvest festival is about to begin. Find Elder Thom in the village square.",
      log: "Arrived in Emberwick for the Harvest festival.",
      at: atC("thom"),
    },
    {
      short: "The Warm Lantern",
      text: "The Hearthstone is gone, and so is the wizard Orrin. His apprentice Pell wants you in the tower.",
      log: "The Hearthstone was stolen. Without it, every fire in Emberwick dies at midnight.",
      at: atPellTower,
    },
    {
      short: "Fill the Lantern",
      text: "Orrin left you a lantern. Hold it to the fire under Pell’s cauldron and draw its flame (F).",
      log: "Orrin left a lantern for “a stranger who walks with a dwarf and an elf”. It lit for you.",
      at: atF("cauldron"),
    },
    {
      short: "The Empty Cradle",
      text: "Go down to Orrin’s undercroft beneath the tower. Kindle the cold candles beside the empty cradle (F).",
      log: "Pell says candles remember.",
      at: locateEmptyCradle,
    },
    {
      short: "What Orrin Did",
      text: "The candles remembered: Orrin took the Hearthstone himself. Tell Elder Thom.",
      log: "Orrin took the Hearthstone himself. “Forgive me, Thom. Not this year.”",
      at: atC("thom"),
    },
    {
      short: "Forge-fire",
      text: "Captain Rook says you’ll want fire with teeth before dark. Draw flame from Hilda’s forge, then talk to Hilda.",
      log: "Thom asked us to find Orrin before midnight.",
      at: locateForge,
    },
    {
      short: "The West Road",
      text: "Orrin walked the west road toward the Barrow Downs every evening this week. Find where he camped, and kindle his campfire.",
      log: "Hilda put forge-fire in Brakka’s axe, and gave us a spark of her hearth.",
      at: atF("camp_orrin"),
    },
    {
      short: "The Kindling Stones",
      text: () =>
        `Light the seven stone braziers of the Kindling Stones in the right order to open the founders' barrow. The altar holds a clue${G.spells.reveal ? " — Reveal (3) will show it" : " that only candle-light (Reveal) can show: draw from any old candle first"}.`,
      log: "At Orrin’s camp the fire showed him meeting a tall elf with a staff. Elowen.",
      at: locateKindlingStones,
    },
    {
      short: "The Founders’ Barrow",
      text: "The stones have opened the founders’ barrow. Go down to the founders and kindle the candles on Ada’s tomb.",
      log: "The Kindling Stones answered. The barrow stands open.",
      at: locateBarrowTomb,
    },
    {
      short: "Elowen",
      text: "Elowen wants to talk, away from the dead. Leave the barrow.",
      log: "Ada Emberwick cut the Hearthstone from the heart of the Wood. Every Kindler since has paid for it with their warmth.",
      at: locateBarrowExit,
    },
    {
      short: "Mother Hesk",
      text: "Orrin went into the Gloamwood, whose path is warded with wisp-lamps. Mother Hesk, out in the Wisp Fen, knows how to catch a wisp.",
      log: "Elowen is of the Wood. She brought us here for its heart.",
      at: atC("hesk"),
    },
    {
      short: "Catch a Wisp",
      text: "Stand still near a wisp over the fen pools and let it come to your lantern. Then draw its flame (F).",
      log: "Mother Hesk: wisps come to warm things that hold still.",
      at: locateNearestWisp,
    },
    {
      short: "The Gloamwood",
      text: () => {
        const lit = LAMPS.filter((lamp) => lamp.lit).length;
        return `Follow the old path into the Gloamwood, north of the mill. Light its wisp-lamps with Wisp (4) — ${lit}/${LAMPS.length} lit — and burn the brambles with Flare (2).`;
      },
      log: "We learned to send a wisp ahead of us.",
      at: locateGloamwoodPath,
    },
    {
      short: "The Hollow",
      text: () =>
        `The Hollow is a knot of the Wood’s grief, wrapped around Orrin. Kindle its four cold braziers (${SITES.hollow.braziers.filter((brazier) => brazier.lit).length}/4) to burn away its shroud, then strike with Flare.`,
      log: "In the heart of the Gloamwood, the Hollow rose.",
      at: locateHollowBrazier,
    },
    {
      short: "Before Midnight",
      text: () =>
        `Midnight is coming. A new fire will need sparks freely given — you carry ${G.sparks.length} of ${SPARK_TOTAL} (seven would be plenty). The village is waiting on the Long Field in the Southfields: talk to anyone there, then join Thom at the bonfire when you're ready.`,
      log: "We freed Orrin. The heart of the Wood is in your lantern.",
      at: locateLongFieldBonfire,
    },
    {
      short: "The Long Field",
      text: "The whole village is on the Long Field, and the Wood has come for its heart.",
      log: "At midnight, on the Long Field, the Wood came for its heart.",
      at: locateLongField,
    },
    {
      short: "Midnight",
      text: "Hold on until midnight.",
      log: "The year turned.",
      at: null,
    },
    {
      short: "Morning",
      text: "The long night is over.",
      log: "",
      done: true,
      at: null,
    },
  ],
};
