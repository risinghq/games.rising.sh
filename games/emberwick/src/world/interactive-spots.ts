import { SITES } from "../regions/region-types-paths.js";
import { UGP } from "../under/state.js";
import { V } from "../village/state.js";
import { CUT } from "../systems/cutaway.js";
import { SPOTS } from "../systems/interaction-state.js";
import { G, q, qSet } from "../state.js";
import { say } from "../dialog/dialogue.js";
import { cutscene } from "../dialog/cutscene.js";
import { MAGIC } from "../magic/magic-types-config.js";
import type { StoryXYZ } from "../story/types-and-helpers.js";
import { BR, EL } from "../story/types-and-helpers.js";
import { STORY } from "./shared-types-helpers.js";
import { carryShow } from "./carryables.js";

// ---- interactive spots that aren't fires or people ---------------------------------------------------------------------
export function setupSpots(): void {
  const D: StoryXYZ = SITES.barrowDoor;
  SPOTS.push({
    id: "slab",
    x: D.x + 1.4,
    z: D.z,
    verb: "Read",
    name: "the sealing stone",
    title: "the founders’ barrow",
    when: () => !G.flags.slabOpen,
    act: () =>
      cutscene("slab", async () => {
        await say(
          "nar",
          "A slab of grey stone fills the doorway, cut with seven flames in a ring. Beneath them: “The founders sleep. The stones keep the door.”",
        );
        if (q("main") < 7)
          await say(
            BR(),
            "Locked. Good. I don’t like the dead and they don’t like me.",
          );
        else
          await say(
            EL(),
            "The Kindling Stones, on the hill to the south. Light them, and the door will open.",
          );
      }),
  });
  SPOTS.push({
    id: "altar",
    x: SITES.altar.x,
    z: SITES.altar.z,
    r: 0.6,
    verb: "Examine",
    name: "the altar stone",
    title: "the Kindling Stones",
    act: () =>
      cutscene("altar", async () => {
        if (
          G.flags.readAltar ||
          (MAGIC.rev.t !== null &&
            MAGIC.rev.t < 16 &&
            Math.hypot(
              MAGIC.rev.x - SITES.altar.x,
              MAGIC.rev.z - SITES.altar.z,
            ) < 14)
        ) {
          G.flags.readAltar = true;
          await say(
            "nar",
            "Under the candle-light the carving stands out sharp: seven flames in a ring, and a sun rising over the one to the east. A line of old letters: “As the sun walks, so walks the fire.”",
          );
          await say(
            EL(),
            "East first, where the sun rises. Then round the way the sun goes: south, west, and north last.",
          );
        } else {
          await say(
            "nar",
            "Something is carved into the capstone, worn almost smooth. You can make out a ring, and not much else.",
          );
          await say(
            EL(),
            G.spells.reveal
              ? "Candle-light shows what is hidden. Try Reveal here."
              : "Old candle-light would show it. Draw from the chapel’s altar candles, or any candle that remembers the Hearthstone.",
          );
        }
      }),
  });
  SPOTS.push({
    id: "cocoon",
    x: SITES.cocoon.x,
    z: SITES.cocoon.z,
    r: 1,
    verb: "Look at",
    name: "the cocoon",
    title: "at the foot of the great tree",
    when: () => q("main") < 12,
    act: () =>
      cutscene("cocoon", async () => {
        await say(
          "nar",
          "A shape of cold shadow is wrapped around something against the trunk of the dead tree. Inside, faintly, a tall pointed hat.",
        );
        await say(
          BR(),
          "That’s a wizard. That’s a wizard in a… a gloam pudding.",
        );
      }),
  });
  SPOTS.push({
    id: "toad",
    x: SITES.toadIsle.x - 0.6,
    z: SITES.toadIsle.z + 0.2,
    verb: "Pick up",
    name: "Bartholomew",
    title: "a toad of enormous dignity",
    when: () => q("toad") === 0 && !G.carry,
    act: () =>
      cutscene("toad", async () => {
        await say(
          "nar",
          "The toad regards you with the weary contempt of a duke who has been kept waiting. He is wearing a very small hat.",
        );
        if (STORY.toad) STORY.toad.visible = false;
        G.carry = "toad";
        G.items.toad = true;
        carryShow("toad");
        qSet("toad", 1);
        await say(BR(), "Why is the toad wearing a hat.");
        await say(EL(), "I think the wizard has been here.");
      }),
  });
  SPOTS.push({
    id: "cat",
    x: SITES.catIsle.x - 0.3,
    z: SITES.catIsle.z + 0.2,
    verb: "Pick up",
    name: "Smudge",
    title: "a grey cat, one white sock",
    when: () => q("cat") >= 0 && q("cat") < 2 && !G.carry,
    act: () =>
      cutscene("catpick", async () => {
        await say(
          "nar",
          "Smudge allows himself to be picked up, on the clear understanding that this was his idea.",
        );
        if (STORY.cat) {
          STORY.cat.root.visible = false;
          STORY.cat.gone = true;
        }
        G.carry = "cat";
        G.items.cat = true;
        carryShow("cat");
        qSet("cat", 2);
      }),
  });
  SPOTS.push({
    id: "stash",
    x: SITES.stash.x,
    z: SITES.stash.z,
    verb: "Search",
    name: "the hay",
    title: "in the old barn",
    when: () => q("pumpkins") === 1 && CUT.b === V.barn,
    act: () =>
      cutscene("stash", async () => {
        await say(
          "nar",
          "Under the hay: three enormous pumpkins, each with a name painted on it. BERTHA. BIG BERTHA. THE OTHER BERTHA. And a pair of very large old boots.",
        );
        await say(BR(), "Washtub footprints. Of course.");
        qSet("pumpkins", 2);
      }),
  });
  SPOTS.push({
    id: "sack",
    x: UGP.nettleSack.x,
    z: UGP.nettleSack.z,
    y: UGP.nettleSack.y,
    ug: true,
    verb: "Take",
    name: "Nettle’s sack",
    when: () => q("tunnel") === 1 && !G.carry,
    act: () => {
      G.carry = "sack";
      G.items.sack = true;
      carryShow("sack");
      qSet("tunnel", 2);
    },
  });
  SPOTS.push({
    id: "sheaf",
    x: SITES.sheaf.x,
    z: SITES.sheaf.z,
    r: 0.4,
    verb: "Look at",
    name: "the Last Sheaf",
    title: "never cut",
    when: () => q("main") < 15,
    act: () =>
      cutscene("sheaf", async () => {
        await say(
          "nar",
          "One sheaf of wheat stands alone in the middle of the stubble, tied with a red ribbon. Every other stalk on the Long Field has been cut.",
        );
        await say(
          q("main") >= 14 ? EL() : BR(),
          q("main") >= 14
            ? "Every year they leave it for the Wood, and every year they forget why."
            : "They missed a bit.",
        );
      }),
  });
}
