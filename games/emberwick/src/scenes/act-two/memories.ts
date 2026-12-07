// ---- act two: the vale by night --------------------------------------------------------------------------------------------
import { terrainH } from "../../core/terrain/height-cache.js";
import { SITES } from "../../regions/region-types-paths.js";
import { V } from "../../village/state.js";
import { player } from "../../registry/placement.js";
import { q, qSet } from "../../state.js";
import { wait } from "../../dialog/waits.js";
import { choose, say } from "../../dialog/dialogue.js";
import { walkTo } from "../../dialog/movers.js";
import { camFocus } from "../../dialog/camera.js";
import { makeEcho, removeEcho } from "../../magic/reveal-and-memories.js";
import type {
  StoryCharacter,
  StoryXYZ,
} from "../../story/types-and-helpers.js";
import { BR, EL } from "../../story/types-and-helpers.js";
import { face } from "../../world/shared-types-helpers.js";
import { echoLook } from "../shared.js";
import { MEMORIES } from "../../registry/memories.js";

MEMORIES.camp = {
  async play(): Promise<void> {
    const camp: StoryXYZ = SITES.camp;
    const orrin: StoryCharacter = makeEcho({
      id: "e_orrin",
      name: "Orrin",
      title: "a memory",
      look: echoLook("orrin"),
      x: camp.x - 1.0,
      z: camp.z + 0.3,
      y: camp.y,
    });
    orrin.pose = "sit";
    orrin.sitY = 0.28;
    orrin.act = "read";
    face(orrin, camp);
    const stranger: StoryCharacter = makeEcho({
      id: "e_elf",
      name: "A tall stranger",
      title: "a memory",
      look: EL().rig!.look,
      x: camp.x + 7,
      z: camp.z - 6,
      y: terrainH(camp.x + 7, camp.z - 6),
    });
    stranger.act = "staff";
    camFocus(camp.x, camp.y + 1, camp.z, 13);
    await wait(0.6);
    await say(
      orrin,
      `“The fire was never ours.” Ada, you could have been a little less cryptic.`,
    );
    await walkTo(stranger, camp.x + 1.5, camp.z - 1.1, { speed: 1.2 });
    orrin.pose = "stand";
    orrin.act = null;
    face(stranger, orrin);
    face(orrin, stranger);
    await say(orrin, `You came. I half thought I'd dreamed your letters.`);
    await say(stranger, `The year turns in three nights. Will you do it?`);
    await say(
      orrin,
      `I've read her stones a hundred times. The words don't change. Yes. I'll take it back, before the Kindling. Before Thom—`,
    );
    await say(stranger, `And the village?`);
    await say(
      orrin,
      `I'll think of something. I always think of something. Usually it's a hat.`,
    );
    await say(
      orrin,
      `But I can't carry it into the Wood. Not far. It knows whose heir I am. It needs a wick.`,
    );
    await say(stranger, `Then I will bring you one.`);
    await wait(0.6);
    removeEcho(orrin);
    removeEcho(stranger);
  },
  async after(): Promise<void> {
    const stranger = EL(),
      brakka = BR();
    face(brakka, stranger);
    face(stranger, player);
    await say(brakka, `Tall. Pale. Staff. Talks like a poem.`);
    await say(stranger, `Yes.`);
    await say(brakka, `That was you.`);
    await say(stranger, `Yes.`);
    await say(
      stranger,
      `I will tell you everything. But not here, by a cold fire, in a hurry. Orrin went to the founders' barrow. Let the founders hear it too.`,
    );
    const choice: number = await choose([
      "Tell us now.",
      "The barrow, then. But you will tell us.",
    ]);
    if (choice === 0) {
      await say(
        stranger,
        `Then a little, now: I knew Orrin. We wrote to each other for a year. I asked him to do this. And I brought you here because he needed you.`,
      );
      await say(brakka, `Needed us for WHAT?`);
      await say(stranger, `Not “us”. Please. The barrow.`);
    } else await say(stranger, `I will. I promise you.`);
    await say(
      stranger,
      `The barrow is sealed. Orrin wrote that the Kindling Stones open it: the ring of standing stones just south-west of here.`,
    );
    if (q("main") < 7) qSet("main", 7);
  },
};
MEMORIES.farm = {
  async play(): Promise<void> {
    const farm = V.farm,
      firstTroll: StoryXYZ = farm.localY(-1.6, farm.levels[0]!, 2.4),
      secondTroll: StoryXYZ = farm.localY(-0.4, farm.levels[0]!, 2.7),
      barnDoor: StoryXYZ = farm.localY(1.6, farm.levels[0]!, 4.6);
    const pip: StoryCharacter = makeEcho({
      id: "e_pip",
      name: "A small thief",
      title: "a memory",
      look: echoLook("pip"),
      x: firstTroll.x,
      z: firstTroll.z,
      y: firstTroll.y,
      b: farm,
      f: 0,
    });
    const nell: StoryCharacter = makeEcho({
      id: "e_nell",
      name: "Another small thief",
      title: "a memory",
      look: echoLook("nell"),
      x: secondTroll.x,
      z: secondTroll.z,
      y: secondTroll.y,
      b: farm,
      f: 0,
    });
    camFocus(
      (firstTroll.x + secondTroll.x) / 2,
      firstTroll.y + 0.9,
      (firstTroll.z + secondTroll.z) / 2,
      10,
    );
    await wait(0.5);
    await say(nell, `Shh! He'll hear!`);
    await say(
      pip,
      `He's not here, he's out looking for them. That's the POINT.`,
    );
    await say(
      nell,
      `Dad's old boots. Stomp, stomp. Everyone'll think it's the troll.`,
    );
    await say(pip, `Bertha's too heavy. Get Big Bertha's other end.`);
    await say(nell, `Which one's Big Bertha?`);
    await say(pip, `The BIG one.`);
    walkTo(nell, barnDoor.x, barnDoor.z, { speed: 1.4 });
    await walkTo(pip, barnDoor.x + 0.6, barnDoor.z, { speed: 1.4 });
    removeEcho(pip);
    removeEcho(nell);
  },
  async after(): Promise<void> {
    await say(
      BR(),
      `Two very small trolls. They rolled them toward that old barn.`,
    );
    if (q("pumpkins") < 1) {
      if (q("pumpkins") < 0) qSet("pumpkins", 0, { quiet: true });
      qSet("pumpkins", 1);
    }
  },
};
