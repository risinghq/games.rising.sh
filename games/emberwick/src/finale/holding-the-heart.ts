// Holding the heart through midnight: the Wood's last, worst grab.
// The scene runs in three parts: the setup cutscene, the timed battle in 05_midnight-battle.ts,
// and the midnight cutscene that ends the game.
import { PI } from "../core/shared.js";
import { SITES } from "../regions/region-types-paths.js";
import { KFIRES } from "../core/kfires.js";
import { player } from "../chars/population/placement.js";
import { burst } from "../systems/particles.js";
import { TIME } from "../systems/lighting/time-keys.js";
import { CAM } from "../systems/camera.js";
import { teleportParty } from "../systems/companions.js";
import { fixPartyY } from "../ui/support.js";
import { UI } from "../ui/compose.js";
import { G, qSet } from "../state.js";
import { wait } from "../dialog/waits.js";
import { say } from "../dialog/dialogue.js";
import { cutscene } from "../dialog/cutscene.js";
import { walkTo } from "../dialog/movers.js";
import { camFrame } from "../dialog/camera.js";
import { MAGIC } from "../magic/magic-types-config.js";
import { setFireLit } from "../magic/fire/index.js";
import { COMBAT } from "../combat/enemy-core/state-stats.js";
import { killEnemy } from "../combat/enemy-core/enemy-lifecycle.js";
import { AUDIO } from "../audio/audio.js";
import type { StoryCharacter, StoryFire } from "../story/types-and-helpers.js";
import { BR, EL, N } from "../story/types-and-helpers.js";
import type { StoryField } from "../world/shared-types-helpers.js";
import { STORY, face } from "../world/shared-types-helpers.js";
import { FIELD } from "../world/npc-state.js";
import { heartMesh } from "../scenes/shared.js";
import { DARK, FINALE } from "./midnight-field/state.js";
import { endGame } from "./endings.js";
import {
  FIRST_REINFORCEMENT_DELAY,
  FIRST_SLAM_DELAY,
  MIDNIGHT_BATTLE_SECONDS,
  NEVER_SNUFFED_FIRES,
} from "./midnight-battle.js";
import { dissolveHart } from "./hart-dissolve.js";

export async function finaleHold(kind: "old" | "wick"): Promise<void> {
  const field = FIELD();
  const thom = N("thom")!;
  const orrin = N("orrin")!;
  qSet("main", 16, { quiet: true });

  await cutscene("hold", async () => {
    if (kind === "old") await thomTakesTheHeart(thom, field);
    else await wickStandsWithTheVillage();
    await say(orrin, `Here it comes!`);
    AUDIO.roar?.();
    CAM.shake = 1;
  });

  await fightUntilMidnight(field);
  await cutscene("midnight", () => midnightScene(kind, thom, orrin));
  endGame(kind);
}

async function thomTakesTheHeart(
  thom: StoryCharacter,
  field: StoryField,
): Promise<void> {
  await say(thom, `Thank you.`);
  G.items.heart = false;
  MAGIC.tint = null;
  const heart = heartMesh(1.3);
  heart.position.set(0, -0.66, 0.15);
  thom.rig!.armR.add(heart);
  STORY.thomHeart = heart;
  thom.act = "point";
  await walkTo(thom, field.bx - 1.4, field.bz - 0.4, { speed: 1.2 });
  face(thom, STORY.hart!.g.position);
  await say(thom, `Stand close, everyone. It's going to be cold.`);
}

async function wickStandsWithTheVillage(): Promise<void> {
  await say(N("thom")!, `You? You'd do that? For us?`);
  await say(EL(), `…If you must.`);
  await say(BR(), `Then I'm standing right here.`);
}

// Resolves when the battle timer in finaleUpdate runs out. A faint puts the party back by the fire.
async function fightUntilMidnight(field: StoryField): Promise<void> {
  COMBAT.calm = false;
  AUDIO.forcedMood = "combat";
  COMBAT.faintHook = () => {
    teleportParty(field.bx + 2.6, field.bz + 2.2, -PI / 2);
    fixPartyY();
  };
  UI.toast(
    "Midnight",
    "Hold on until the year turns. Keep the gloam off the Long Field.",
    "combat",
    5,
  );
  await new Promise<void>((resolve) => {
    FINALE.battle = {
      t: 0,
      dur: MIDNIGHT_BATTLE_SECONDS,
      next: FIRST_REINFORCEMENT_DELAY,
      slam: FIRST_SLAM_DELAY,
      res: resolve,
    };
  });
  COMBAT.faintHook = null;
  AUDIO.forcedMood = "hush";
}

async function midnightScene(
  kind: "old" | "wick",
  thom: StoryCharacter,
  orrin: StoryCharacter,
): Promise<void> {
  const isThom = kind === "old";
  const marta = N("marta")!;
  COMBAT.calm = true;
  // Wherever the fight left us, look to the bonfire.
  const bonfire: StoryFire = SITES.bonfire;
  camFrame(isThom ? [thom, bonfire, player] : [player, bonfire, BR(), EL()], {
    yaw: fireYaw(),
    min: 12,
    max: 30,
  });
  await midnightOut();
  await say(
    "nar",
    isThom
      ? `In the dark, Thom lifts the heart over his head, the way he has eleven times before.`
      : `In the dark, the heart in your lantern goes cold — and then, slowly, it remembers you, and grows warm again.`,
  );
  await wait(0.8);

  setFireLit(bonfire, true);
  burst(bonfire.x, bonfire.y + 1, bonfire.z, 80);
  CAM.shake = 0.6;
  DARK.to = 0;
  UI.fade(0, 2.2);
  camFrame(
    isThom
      ? [bonfire, thom, orrin, marta]
      : [bonfire, player, BR(), EL(), marta],
    {
      min: 12,
      max: 28,
      rate: 1.4,
    },
  );
  killEveryEnemy();
  dissolveHart(false);
  await wait(2.2);
  relightAll();
  await say(marta, `It's lit. Oh, it's lit…`);

  if (isThom) {
    thom.pose = "kneel";
    await say(thom, `…There. That's twelve.`);
    await say(orrin, `Thom? Thom. Somebody, blankets. ALL the blankets.`);
  } else {
    await say(BR(), `You alright? You're… you're glowing a bit.`);
    await say(
      EL(),
      `It has taken hold of you. You will not be cold again. And you will not leave.`,
    );
  }
}

function killEveryEnemy(): void {
  for (const enemy of COMBAT.enemies) {
    if (!enemy.alive) continue;
    enemy.ring = null;
    killEnemy(enemy);
  }
}

// Every flame on the field goes out. The lit ones are remembered so relightAll can restore them.
export async function midnightOut(): Promise<void> {
  TIME.h = 23.998;
  AUDIO.forcedMood = "hush";
  AUDIO.bell?.(12);
  await wait(0.8);
  for (const fire of KFIRES) {
    if (!fire.lit || NEVER_SNUFFED_FIRES.includes(fire.kind)) continue;
    fire.wasLit = true;
    setFireLit(fire, false, true);
  }
  DARK.to = 1;
  UI.fade(0.62, 1.4);
  await say(
    "nar",
    `Midnight. Every flame on the Long Field goes out at once, as if something had breathed in. Then every window in Emberwick, far off up the road. Then the stars seem the only lights left in the world.`,
  );
  await wait(0.6);
}

export function relightAll(): void {
  for (const fire of KFIRES) {
    if (fire.wasLit && !fire.lit) setFireLit(fire, true, true);
  }
  DARK.to = 0;
}

// The bonfire, shot from beyond it so the village gathered behind it faces the camera.
export function fireYaw(): number {
  const field = FIELD();
  const bonfire: StoryFire = SITES.bonfire;
  return Math.atan2(bonfire.x - (field.x + 2.6), bonfire.z - (field.z + 6));
}
