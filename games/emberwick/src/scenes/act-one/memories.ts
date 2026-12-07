// ---- act one: memories the candles and the vault remember --------------------------------------
import { UGP } from "../../under/state.js";
import { V } from "../../village/state.js";
import type { ActorNpcSpec } from "../../chars/types.js";
import { G, q, qSet } from "../../state.js";
import { wait } from "../../dialog/waits.js";
import { say } from "../../dialog/dialogue.js";
import { walkTo } from "../../dialog/movers.js";
import { camFocus } from "../../dialog/camera.js";
import { makeEcho, removeEcho } from "../../magic/reveal-and-memories.js";
import type {
  StoryCharacter,
  StoryFire,
  StoryXYZ,
} from "../../story/types-and-helpers.js";
import { BR, EL } from "../../story/types-and-helpers.js";
import { face } from "../../world/shared-types-helpers.js";
import { echoLook, heartMesh } from "../shared.js";
import { MEMORIES } from "../../registry/memories.js";

type MemoryPerson = "thom" | "orrin";

// A transient figure that plays out a remembered scene.
function memoryEcho(
  person: MemoryPerson,
  name: string,
  place: Pick<ActorNpcSpec, "x" | "z"> & Partial<ActorNpcSpec>,
): StoryCharacter {
  return makeEcho({
    id: `e_${person}`,
    name,
    title: "a memory",
    look: echoLook(person),
    ...place,
  });
}

// The inn's hearth: Thom and Orrin stand at these inn-local spots.
const INN_THOM_SPOT = { x: -4.9, z: -0.4 };
const INN_ORRIN_SPOT = { x: -4.7, z: 1.5 };
const INN_MEMORY_CAMERA = { eyeHeight: 1.2, distance: 11 };

MEMORIES.inn = {
  async play(fire: StoryFire): Promise<void> {
    const inn = V.inn;
    const thomSpot: StoryXYZ = inn.localY(
      INN_THOM_SPOT.x,
      inn.levels[0]!,
      INN_THOM_SPOT.z,
    );
    const orrinSpot: StoryXYZ = inn.localY(
      INN_ORRIN_SPOT.x,
      inn.levels[0]!,
      INN_ORRIN_SPOT.z,
    );
    const thom = memoryEcho("thom", "Thom", { ...thomSpot, b: inn, f: 0 });
    const orrin = memoryEcho("orrin", "Orrin", { ...orrinSpot, b: inn, f: 0 });
    face(thom, fire);
    thom.act = "warm";
    face(orrin, thom);
    camFocus(
      (thomSpot.x + orrinSpot.x) / 2,
      thomSpot.y + INN_MEMORY_CAMERA.eyeHeight,
      (thomSpot.z + orrinSpot.z) / 2,
      INN_MEMORY_CAMERA.distance,
    );
    await wait(0.6);
    await say(orrin, `Eleven Kindlings, Thom. Look at your hands.`);
    await say(
      thom,
      `They're old hands, Orrin. Old hands are cold. That's all it is.`,
    );
    await say(
      orrin,
      `Maud did seven. Her father did four. Ada didn't finish one.`,
    );
    await say(thom, `Then I'm doing better than Ada. Pour me another.`);
    await say(orrin, `Let somebody else carry it this year. Let ME carry it.`);
    await say(thom, `You? You'd leave it in a hat.`);
    await say(orrin, `…That is a fair point, and I resent it.`);
    await wait(0.4);
    removeEcho(thom);
    removeEcho(orrin);
  },
  async after(): Promise<void> {
    await say(
      BR(),
      `Kindlings. Cold hands. I'm starting to think this festival has a catch.`,
    );
  },
};

// Tower-local spots in the vault, and how Orrin walks through the memory.
const VAULT_PEDESTAL = { x: 0.75, z: 0.2 };
const VAULT_DOOR = { x: 3.4, z: 0 };
const VAULT_ORRIN_START = { x: -1.9, z: 1.1 };
const VAULT_ORRIN_STOP = { x: -0.6, z: 0.35 };
const VAULT_CAMERA = { eyeHeight: 1.1, distance: 10 };
const HEART_IN_HAND = { x: 0, y: -0.68, z: 0.12 };

MEMORIES.vault = {
  async play(): Promise<void> {
    const tower = V.tower;
    const pedestal = tower.local(VAULT_PEDESTAL.x, VAULT_PEDESTAL.z);
    const door = tower.local(VAULT_DOOR.x, VAULT_DOOR.z);
    const y: number = UGP.VY;
    const orrin = memoryEcho("orrin", "Orrin", {
      x: pedestal[0] + VAULT_ORRIN_START.x,
      z: pedestal[1] + VAULT_ORRIN_START.z,
      y,
      ug: true,
    });
    camFocus(
      pedestal[0],
      y + VAULT_CAMERA.eyeHeight,
      pedestal[1],
      VAULT_CAMERA.distance,
    );
    await wait(0.5);
    await walkTo(
      orrin,
      pedestal[0] + VAULT_ORRIN_STOP.x,
      pedestal[1] + VAULT_ORRIN_STOP.z,
      {
        speed: 1.1,
      },
    );
    face(orrin, { x: pedestal[0], z: pedestal[1] });
    await say(
      orrin,
      `There you are. Three hundred years in a box, and still warm.`,
    );
    const heart = heartMesh();
    heart.position.set(HEART_IN_HAND.x, HEART_IN_HAND.y, HEART_IN_HAND.z);
    orrin.rig!.armR.add(heart);
    orrin.act = "point";
    await say(orrin, `Forgive me, Thom. Not this year. Not you.`);
    orrin.act = null;
    heart.removeFromParent();
    await say(
      "nar",
      `He wraps the glowing coal in a cloth and stows it in his satchel. He takes a hat from the shelf and puts it on. Then a second hat, on top of the first. Then, after some thought, a third.`,
    );
    await say(orrin, `Not a word, Fizz.`);
    await walkTo(orrin, door[0], door[1], { speed: 1.7 });
    removeEcho(orrin);
  },
  async after(): Promise<void> {
    await say(BR(), `The wizard stole his own village's fire.`);
    await say(EL(), `Or carried it away from something.`);
    if (!G.spells.reveal) {
      await say(
        EL(),
        `That candle-flame is old, and it saw clearly. Draw from it, and your lantern will learn to see clearly too.`,
      );
    }
    if (q("main") < 4) qSet("main", 4);
  },
};
