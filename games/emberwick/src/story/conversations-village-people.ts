import { G, giveSpark, q, qSet } from "../state.js";
import { say } from "../dialog/dialogue.js";
import type {
  StoryCharacter,
  StoryConversationFactory,
} from "./types-and-helpers.js";
import { act } from "./types-and-helpers.js";
import { oneOf } from "./conversation-primitives.js";
import { twinsTalk } from "./character-conversation-logic.js";
import { carryShow, placeCatHome } from "../world/carryables.js";
import { ENDLINES } from "../finale/epilogue.js";

export const TALK_VILLAGE: Record<string, StoryConversationFactory> = {
  // -- the weaver --
  bess: (c: StoryCharacter) => async () => {
    const k = q("cat");
    if (G.ending) return void (await oneOf(c, ENDLINES.bess()));
    if (k < 0 && q("main") >= 1) {
      await say(
        c,
        `Sit, sit. Mind the cat. …There's no cat. That's the trouble. Smudge hasn't come home and it's nearly dark.`,
      );
      await say(
        c,
        `Grey, one white sock, opinions about everything. Ned the fisherman sees everything that moves on the water. Ask him.`,
      );
      qSet("cat", 0);
      return;
    }
    if (k === 2) {
      await say(c, `SMUDGE. You wretched, wandering… oh, come here.`);
      await say(
        "nar",
        "Smudge pours himself out of your arms and onto the hearthrug, as if he has been there all evening.",
      );
      await say(
        c,
        `I've nothing to give you but a spark of my hearth. It's old, and it's mine, and it's yours.`,
      );
      G.carry = null;
      carryShow(null);
      G.items.cat = false;
      giveSpark("bess", "Old Bess");
      qSet("cat", 3);
      placeCatHome();
      return;
    }
    await oneOf(c, [
      `Fifty years at that loom. My fingers know the pattern better than I do.`,
      `There's always a cat. Except tonight.`,
      `Out on the fen after dark? Take a stick. For the wisps, not for Smudge.`,
    ]);
  },
  ned: (c: StoryCharacter) => async () => {
    if (G.ending) return void (await oneOf(c, ENDLINES.ned()));
    if (q("cat") === 0) {
      await say(
        c,
        `A grey cat? One white sock? Aye. Out on the fen this afternoon, at the end of the old cat-walk, on the little island. Sitting there like he'd paid for it.`,
      );
      await say(
        c,
        `Planks have rotted through near the end. You'd want stepping stones. The old wisp-stones, if you can wake them.`,
      );
      qSet("cat", 1);
      return;
    }
    await oneOf(c, [
      `Shh. You'll scare the fish. And the fish are already very nervous.`,
      `Caught a boot this morning. Left boot. Still waiting on the right one.`,
      `The wisps are out on the fen tonight. Pretty. Don't follow them.`,
    ]);
  },
  // -- the farmer and the twins --
  wil: (c: StoryCharacter) => async () => {
    const p = q("pumpkins");
    if (G.ending) return void (await oneOf(c, ENDLINES.wil()));
    if (p < 0 && q("main") >= 1) {
      await say(
        c,
        `My prize pumpkins are gone. Bertha, Big Bertha and the Other Bertha. Judging's tomorrow.`,
      );
      await say(
        c,
        `Rook says troll. There's footprints, right enough. Big as washtubs. But I've lived under that mountain fifty years and the troll's never once taken a Bertha.`,
      );
      await say(
        c,
        `Would you look about my farm? South road, past the Long Field. My hearth'll have gone cold, I've been out looking since noon.`,
      );
      qSet("pumpkins", 0);
      return;
    }
    if (p === 3) {
      await say(c, `In the barn? Under the hay? All three of 'em?`);
      if (G.flags.twinsConfess) {
        await say(
          c,
          `…And the twins told me themselves, the little horrors. In my old boots, they said. I laughed till I cried.`,
        );
      } else
        await say(
          c,
          `Must've been the troll moved them. Very considerate troll.`,
        );
      await say(
        c,
        `You've done me a kindness on a cold night. Take a spark of my hearth.`,
      );
      giveSpark("wil", "Farmer Wil");
      qSet("pumpkins", 4);
      return;
    }
    await oneOf(c, [
      `Biggest pumpkin contest is tomorrow. If there is a tomorrow.`,
      `That scarecrow on the Long Field's called Gerald. He's doing his best.`,
      `We always leave the last sheaf standing on the Long Field. For luck. My granddad did, and his.`,
    ]);
  },
  pip: (c: StoryCharacter) => () => twinsTalk(c),
  nell: (c: StoryCharacter) => () => twinsTalk(c),
  // -- the provisioners, the grocer, the regulars --
  tobias: (c: StoryCharacter) => async () =>
    oneOf(
      c,
      G.ending
        ? ENDLINES.minor()
        : act() === "A0"
          ? [
              `Tobias & Daughters: rope, lamp oil, pumpkin seeds and potions of questionable origin.`,
              `My girls run things upstairs. I just count the coppers.`,
            ]
          : [
              `Lamp oil's half price tonight. Everyone's buying. Nobody's laughing.`,
              `Thirty years I've sold lamp oil. Never thought it'd matter.`,
            ],
    ),
  wren: (c: StoryCharacter) => async () =>
    oneOf(
      c,
      G.ending
        ? ENDLINES.minor()
        : [
            `Sewing festival banners. Twelve down, forty to go. I don't know why I'm still sewing. My hands like it.`,
            `Papa says the gloam can't come into the village while the lamps are lit. Papa says a lot of things.`,
          ],
    ),
  greta: (c: StoryCharacter) => async () =>
    oneOf(
      c,
      G.ending
        ? ENDLINES.minor()
        : act() === "A0"
          ? [
              `Apples! Three for a copper! Pumpkins, two for a smile!`,
              `The lanterns are lit at dusk. Best view's right here by the fountain.`,
            ]
          : [
              `Take an apple. Take two. Nobody's buying, and I can't stand still.`,
              `My gran said the Wood used to be green. I thought it was a story.`,
            ],
    ),
  hob: (c: StoryCharacter) => async () =>
    oneOf(
      c,
      G.ending
        ? ENDLINES.minor()
        : [
            `Off to Mira's for a pumpkin loaf. Don't tell my wife.`,
            `If the fires go out I'm sleeping at the bakery. The oven stays warm for hours.`,
          ],
    ),
  fennick: (c: StoryCharacter) => async () =>
    oneOf(
      c,
      G.ending
        ? ENDLINES.minor()
        : [
            `Sixty Harvests I've sat on this stool. Sixty! The stool's held up better than I have.`,
            `In my day smugglers ran brandy under this very floor. Tunnels everywhere. Still are.`,
            `The Kindling, eh? I saw old Elder Maud do it, when I was a lad. She never came to the next one. Nobody talked about it.`,
          ],
    ),
  lyle: (c: StoryCharacter) => async () =>
    oneOf(
      c,
      G.ending
        ? ENDLINES.minor()
        : [
            `Oh, the goose was gold and the ale was brown… I'm still working on the second verse.`,
            `I'm writing a song about tonight. It doesn't have an ending yet.`,
          ],
    ),
  quill: (c: StoryCharacter) => async () =>
    oneOf(
      c,
      G.ending
        ? ENDLINES.minor()
        : [
            `I'm writing to my sister about Emberwick. She'll never believe the part about the troll.`,
            `Room three has the best view. Of the stairwell, mostly.`,
          ],
    ),
  tamsin: (c: StoryCharacter) => async () =>
    oneOf(
      c,
      G.ending
        ? ENDLINES.minor()
        : [
            `…and bless the bakers, and the brewers, and whoever keeps fixing the fountain, and please, please let the fires stay lit…`,
          ],
    ),
  dunstan: (c: StoryCharacter) => async () =>
    oneOf(
      c,
      G.ending
        ? ENDLINES.minor()
        : [
            `Dunstan. I keep the cellar. Forty barrels of cider, nineteen of ale, and one Marta says not to ask about.`,
            `That wine rack has always stood open like that. Nothing behind it. Just a draught. A very long, very old draught.`,
            `…thirty-eight, thirty-nine… I count when I'm frightened. Don't mind me.`,
          ],
    ),
};
