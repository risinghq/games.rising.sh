import { rnd } from "../core/shared.js";
import { SITES } from "../regions/region-types-paths.js";
import { player } from "../chars/population/placement.js";
import { PS, _pc, burst } from "../systems/particles.js";
import { CAM } from "../systems/camera.js";
import { UI } from "../ui/compose.js";
import { G, giveSpark, qSet, saveGame } from "../state.js";
import { wait } from "../dialog/waits.js";
import { choose, say } from "../dialog/dialogue.js";
import { cutscene } from "../dialog/cutscene.js";
import { camFocus } from "../dialog/camera.js";
import { MAGIC } from "../magic/magic-types-config.js";
import { spawnBoss } from "../combat/boss-fight.js";
import { AUDIO } from "../audio/audio.js";
import type { StoryXYZ } from "../story/types-and-helpers.js";
import { BR, EL, N } from "../story/types-and-helpers.js";
import { giveHat } from "../world/collectibles.js";
import type { StoryEnemy } from "../world/shared-types-helpers.js";
import { STORY, face } from "../world/shared-types-helpers.js";
import { placeFieldCrowd, trollAwakePose } from "../world/npc-state.js";
import { HEART_TINT } from "./shared.js";

// ---- act three: the Gloamwood -------------------------------------------------------------------------------------------------
export async function sceneHollow(): Promise<void> {
  const T: StoryXYZ = SITES.greatTree,
    o = N("orrin")!;
  await cutscene("hollow", async () => {
    camFocus(SITES.cocoon.x, T.y + 1.8, SITES.cocoon.z + 1, 17);
    await wait(1.0);
    await say(BR(), `That's a wizard. That's a wizard in a gloam pudding.`);
    await say(o, `Mmf! Don't— the braziers! Light the BRAZIERS!`);
    G.flags.hollowAwake = true;
    const e: StoryEnemy = spawnBoss();
    CAM.shake = 1.2;
    AUDIO.roar?.();
    camFocus(e.x, e.y + 3.5, e.z, 22);
    await wait(1.6);
    await say(
      EL(),
      `It's the Wood's grief, knotted round him. It can't hold its shape in firelight. Kindle the braziers, all four, then strike!`,
    );
  });
  qSet("main", 13);
}
export async function sceneRescue(): Promise<void> {
  const o = N("orrin")!,
    C: StoryXYZ = SITES.cocoon;
  G.flags.bossDead = true;
  await cutscene("rescue", async () => {
    camFocus(C.x, C.y + 1, C.z, 12);
    for (let i = 0; i < 80; i++)
      PS.n.spawn(
        C.x + rnd(-1, 1),
        C.y + rnd(0, 2),
        C.z + rnd(-1, 1),
        rnd(-1, 1),
        rnd(0.5, 2),
        rnd(-1, 1),
        rnd(1, 2),
        0.3,
        0.8,
        _pc.set(0x140c1c),
        0.7,
        0,
        { drag: 0.8 },
      );
    if (STORY.cocoon) STORY.cocoon.visible = false;
    await wait(1.2);
    o.talkable = true;
    await say(o, `Oh, good. Oh, very good. Hello.`);
    o.pose = "stand";
    face(o, player);
    await say(o, `You must be the wick. You're taller than in her letters.`);
    face(o, EL());
    await say(o, `You found one.`);
    await say(EL(), `I found one.`);
    face(o, player);
    await say(
      o,
      `I tried, you know. I got it all the way here. I put it to the tree, and the tree… is dead. Properly dead. You can't push a heart back into a corpse. I tried for an hour. I have never felt so silly.`,
    );
    await say(
      o,
      `And then the Wood's grief noticed me, and wrapped me up like a sausage roll, and I've been listening to it cry ever since.`,
    );
    await say(
      o,
      `A heart has to be given. To something living, that will take it. And the Wood is all gloam now: cold, and scattered. It won't gather in one place until it's called.`,
    );
    await say(EL(), `Midnight. When the year turns, it comes for its fire.`);
    await say(
      o,
      `To wherever the fire is held. To the Long Field, where Thom will be standing with his whole village, waiting to hold a stone he hasn't got.`,
    );
    await say(
      o,
      `Every year we leave the last sheaf standing on that field. For luck, we say. It was Ada's custom. It's an apology. We forgot it was an apology.`,
    );
    await say(
      "nar",
      `Orrin takes a cloth bundle from his satchel and unwraps it. The Hearthstone is not a stone at all. It is a coal the size of a fist, and it is beating, very slowly.`,
    );
    await say(o, `You carry it. It likes you.`);
    giveHeart();
    await say(
      BR(),
      `Question. If the Wood gets its fire back, what does the village burn?`,
    );
    await say(
      o,
      `Nothing. Not one ember descended from the heart will stay lit past midnight.`,
    );
    await say(
      BR(),
      `Then we strike a new one. Dwarves don't borrow fire. We make it.`,
    );
    await say(
      BR(),
      `But a new fire on a cold night needs feeding. Something warm for it to catch on.`,
    );
    await say(EL(), `Sparks. Freely given.`);
    await say(
      o,
      `The old custom! Oh, that's— Thom will hate it. It might even work.`,
    );
    await say(
      o,
      `Go on ahead. I'll be on the Long Field before you. I have a hat for…`,
    );
    await say("nar", `He pats his head. There is no hat on it.`);
    await say(o, `…I had a hat for this.`);
    burst(o.x, o.y + 1, o.z, 60);
    AUDIO.whoosh?.("ghost");
    o.away = true;
    await wait(0.6);
  });
  qSet("main", 14);
  placeFieldCrowd();
  UI.toast(
    "Midnight is coming",
    "The whole village has gone to the Long Field. Gather what sparks you can on the way.",
    "quest",
    6,
  );
}
function giveHeart(): void {
  G.items.heart = true;
  MAGIC.tint = HEART_TINT;
  G.flameMax += 4;
  G.flame = G.flameMax;
  UI.toast(
    "The heart of the Wood",
    "It beats in your lantern, slow and warm. Your lantern holds more flame than ever.",
    "spell",
    5,
  );
  saveGame();
}
export async function sceneTrollWake(): Promise<void> {
  const tr = N("troll")!;
  await cutscene("troll", async () => {
    camFocus(tr.hx!, tr.y + 2.2, tr.hz! + 1.8, 12);
    await say(
      "nar",
      `The fire crackles. Something the size of a haystack stirs, sniffs, and opens one enormous yellow eye.`,
    );
    if (tr.headG) tr.headG.rotation.set(0.15, 0, 0.1);
    CAM.shake = 0.5;
    await say(tr, `WHO LIT TROLL'S FIRE.`);
    await say(BR(), `…Them.`);
    await say(
      tr,
      `…Oh. Small warm one. Hello. Troll was dreaming. Of pumpkins. Is it pumpkins?`,
    );
    const i: number = await choose([
      "They say you stole the Hearthstone.",
      "They say you stole Wil’s pumpkins.",
    ]);
    if (i === 1) {
      await say(
        tr,
        `Troll take pumpkins that roll past the north fence. That is the deal.`,
      );
      await say(
        tr,
        `Ada make the deal. “Keep the cold up top, Grumblethorn,” Ada say, “and the pumpkins at the north fence are yours.” Troll say: deal.`,
      );
    } else
      await say(
        tr,
        `Troll not take fire. Fire hurts troll. Troll only like fire for warming feet.`,
      );
    await say(
      tr,
      `Troll keep the high pass. Three hundred years. The cold comes down off the mountain, and troll sits on it.`,
    );
    await say(
      tr,
      `Nobody leave pumpkins now. Nobody remember. So troll collects. Troll is not thief. Troll is… owed.`,
    );
    await say(
      tr,
      `The sheep was lost. Sheep was cold. Troll keep sheep warm. Sheep is friend now. Name is Duchess.`,
    );
    await say(
      tr,
      `Fire? Wizard take fire. Wizard walk past cave three nights ago, with too many hats. Wizard leave this for troll. Too small.`,
    );
    giveHat("diplomacy");
    trollAwakePose(tr);
    await say(
      tr,
      `And. Troll keep a little fire in belly, for emergencies. Small warm one is an emergency. Here.`,
    );
    await say(
      "nar",
      `Grumblethorn coughs, delicately, into his enormous hand, and offers you a single glowing ember.`,
    );
    giveSpark("troll", "Grumblethorn");
    await say(BR(), `That is the most disgusting kind thing I have ever seen.`);
    await say(
      tr,
      `At midnight the cold comes down for the fire. Troll come down too. Troll not like gloam.`,
    );
  });
  G.flags.trollAwake = true;
  trollAwakePose(tr);
  qSet("troll", 3);
}
