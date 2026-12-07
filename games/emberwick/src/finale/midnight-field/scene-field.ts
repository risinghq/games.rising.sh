import { PI, lerp } from "../../core/shared.js";
import { terrainH } from "../../core/terrain/height-cache.js";
import { SITES } from "../../regions/region-types-paths.js";
import { player } from "../../chars/population/placement.js";
import { TIME } from "../../systems/lighting/time-keys.js";
import { CAM } from "../../systems/camera.js";
import { CLOCK, G, q, qSet, saveFieldCheckpoint } from "../../state.js";
import { wait } from "../../dialog/waits.js";
import { choose, say } from "../../dialog/dialogue.js";
import { cutscene } from "../../dialog/cutscene.js";
import { walkTo } from "../../dialog/movers.js";
import { camFocus } from "../../dialog/camera.js";
import { COMBAT } from "../../combat/enemy-core/state-stats.js";
import { killEnemy } from "../../combat/enemy-core/enemy-lifecycle.js";
import { AUDIO } from "../../audio/audio.js";
import type {
  StoryCharacter,
  StoryFire,
} from "../../story/types-and-helpers.js";
import { BR, EL, N } from "../../story/types-and-helpers.js";
import { STORY, face, putAt } from "../../world/shared-types-helpers.js";
import { FIELD, trollToField } from "../../world/npc-state.js";
import { spawnRing } from "./ring.js";
import { finaleHold } from "../holding-the-heart.js";
import { finaleWood } from "../giving-the-heart-back.js";

export async function sceneField(): Promise<void> {
  if (q("main") !== 14) return;
  const F = FIELD(),
    th = N("thom")!,
    o = N("orrin")!,
    rk = N("rook")!,
    tr = N("troll");
  prepareFieldNight(rk, tr);
  await cutscene("field", async () => {
    AUDIO.forcedMood = "hush";
    await walkTo(player, F.bx + 1.3, F.bz + 2.4, { speed: 2.4 });
    face(player, th);
    face(th, player);
    camFocus(F.bx - 1, terrainH(F.bx, F.bz) + 1.4, F.bz + 1.5, 17);
    await say(th, `There you are.`);
    face(th, o);
    await say(
      th,
      `Orrin! You daft old— you're alive. You're ALIVE. And you have NO HAT ON.`,
    );
    await say(
      o,
      `I've been in a pudding, Thom. Eleven Kindlings. Look at your hands. They're blue.`,
    );
    await say(th, `And look at theirs.`);
    await say(
      "nar",
      `He nods at the villagers behind him: Marta, Hilda, the twins, Sister Agnes. Their hands are pink with cold, and warm underneath.`,
    );
    await say(
      th,
      `Every winter. Every one of them. That's what the stone is for.`,
    );
    face(th, player);
    await say(
      th,
      `You have it. I can see it in your lantern; I'd know that light anywhere. Give it to me, friend. It's nearly time.`,
    );
    await say(EL(), `Thom. It isn't yours to hold. It never was.`);
    await say(rk, `Careful, elf.`);
    if (G.flags.trollAwake && tr) {
      camFocus(tr.hx!, tr.y + 2.5, tr.hz!, 16);
      await wait(0.6);
      await say(tr, `ELF IS RIGHT.`);
      await say(rk, `…Is that the troll?`);
      await say(tr, `Hello.`);
    }
    // the Wood comes for its heart
    const { hx, hz, base } = await summonWood(F);
    await say(
      "nar",
      `All round the Long Field the dark stands up. Gloam, hundreds of them, in a ring along the walls. And where the ring is thickest something gathers itself out of them: tall as a barn, antlered like a dead tree.`,
    );
    await say(N("agnes")!, `Bless us…`);
    await say(
      o,
      `There. That's the Wood. All of it that's left. It's come for its heart.`,
    );
    camFocus(F.bx - 1, terrainH(F.bx, F.bz) + 1.4, F.bz + 1.5, 17);
    await say(th, `If the fires die tonight, we'll freeze by spring.`);
    await say(BR(), `Not if we make our own.`);
    await say(
      "nar",
      `Brakka holds up a flint and a steel, the way another man might hold up a key.`,
    );
    frameWoodAndBonfire(hx, hz, base);
    const n: number = G.sparks.length;
    await say(
      BR(),
      `Dwarves don't borrow fire. We strike it. And this one's carrying ${sparkCount(n)} of your hearths, freely given. ${n >= 7 ? "That’s a fire, that is." : n >= 4 ? "Might be enough. Might not." : "It’s not much to catch on, I’ll be honest."}`,
    );
    await say(N("hilda")!, `A new fire? Not from the stone?`);
    await say(o, `Not from any stone. From us.`);
    STORY.choice = await chooseHeartsFate(n);
  });
  if (STORY.choice === "wood") finaleWood();
  else finaleHold(STORY.choice === "old" ? "old" : "wick");
}

const MIDNIGHT_CLOCK_HOURS = 23.62;
const CHOICE_CLOCK_HOURS = 23.8;
const FIELD_MAIN_QUEST_STEP = 15;
// Where the Wood's heart rises, relative to the field centre, and how far it starts below ground.
const HART_OFFSET = { x: -9.5, z: -3.5 };
const HART_BURIED_DEPTH = 9;
const HART_RISE_FRAMES = 60;
const HART_RISE_FRAME_SECONDS = 1 / 30;
const HART_ROAR_SHAKE = 1.5;

// Freezes the clock at midnight, clears the village's fights and brings the guard and the
// troll to the field.
function prepareFieldNight(
  guard: StoryCharacter | undefined,
  troll: StoryCharacter | undefined,
): void {
  const F = FIELD();
  saveFieldCheckpoint();
  if (guard) putAt(guard, F.bx + 0.4, F.bz + 2.2, -PI * 0.75, { act: "spear" }); // in from the watch, whatever became of it
  G.track = "main"; // midnight is the only errand left
  qSet("main", FIELD_MAIN_QUEST_STEP, { quiet: true });
  CLOCK.frozen = true;
  TIME.h = MIDNIGHT_CLOCK_HOURS;
  G.flags.noTravel = true;
  for (const e of COMBAT.enemies) if (e.alive) killEnemy(e, true);
  COMBAT.calm = true;
  if (G.flags.trollAwake && troll) trollToField(troll);
}

// The Wood's heart climbs out of the ground west of the bonfire while the ring closes in.
// Returns where it stands so the scene can frame it.
async function summonWood(
  F: ReturnType<typeof FIELD>,
): Promise<{ hx: number; hz: number; base: number }> {
  spawnRing();
  const H = STORY.hart!,
    hx = F.x + HART_OFFSET.x,
    hz = F.z + HART_OFFSET.z,
    base = terrainH(hx, hz);
  H.y = base - HART_BURIED_DEPTH;
  H.g.position.set(hx, H.y, hz);
  H.g.rotation.y = Math.atan2(F.bx - hx, F.bz - hz);
  H.g.visible = true;
  H.heal = 0;
  H.fade = 1;
  H.bow = 0;
  H.mat.uniforms.uFade!.value = 1;
  AUDIO.roar?.();
  CAM.shake = HART_ROAR_SHAKE;
  AUDIO.forcedMood = "gloam";
  camFocus(hx, base + 5, hz, 26);
  for (let i = 0; i <= HART_RISE_FRAMES; i++) {
    const k = i / HART_RISE_FRAMES;
    H.y = lerp(base - HART_BURIED_DEPTH, base, 1 - (1 - k) ** 3);
    await wait(HART_RISE_FRAME_SECONDS);
  }
  return { hx, hz, base };
}

// Swing round so the Wood stands on one side of the screen and the bonfire on the other.
function frameWoodAndBonfire(hx: number, hz: number, base: number): void {
  const bonfire: StoryFire = SITES.bonfire,
    ux = bonfire.x - hx,
    uz = bonfire.z - hz,
    l = Math.hypot(ux, uz) || 1;
  CAM.yawT = Math.atan2(-uz / l, ux / l);
  camFocus((hx + bonfire.x) / 2, base + 3, (hz + bonfire.z) / 2, 25);
}

function sparkCount(n: number): string {
  return n === 0 ? "not one spark" : n === 1 ? "one spark" : n + " sparks";
}

const HEART_FATES = ["old", "wick", "wood"] as const;

async function chooseHeartsFate(
  sparks: number,
): Promise<(typeof HEART_FATES)[number]> {
  TIME.h = CHOICE_CLOCK_HOURS;
  const i: number = await choose([
    {
      t: "Give the heart to Thom.",
      sub: "the old way: he holds it through midnight, as he has eleven times",
    },
    { t: "I’ll hold it myself.", sub: "you are a wick; the fire loves you" },
    {
      t: "Give the heart back to the Wood.",
      sub: sparks
        ? `and let Brakka strike a new fire from the ${sparkCount(sparks)} you carry`
        : "and strike a new fire from nothing at all",
    },
  ]);
  return HEART_FATES[i]!;
}
