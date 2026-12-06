// ---- endings ------------------------------------------------------------------------------------------------------------------
import { PI } from "../core/shared.js";
import { SITES } from "../regions/region-types-paths.js";
import { KFIRES } from "../core/kfires.js";
import { CHARS } from "../chars/models/parts.js";
import { TIME } from "../systems/lighting/time-keys.js";
import { teleportParty } from "../systems/companions.js";
import { fixPartyY } from "../ui/support.js";
import { UI } from "../ui/compose.js";
import { CLOCK, G, saveGame } from "../state.js";
import { wait } from "../dialog/waits.js";
import { MAGIC } from "../magic/magic-types-config.js";
import { setFireLit } from "../magic/fire/index.js";
import { COMBAT } from "../combat/enemy-core/state-stats.js";
import { killEnemy } from "../combat/enemy-core/enemy-lifecycle.js";
import { AUDIO } from "../audio/audio.js";
import type { StoryFire } from "../story/types-and-helpers.js";
import type {
  StoryEnding,
  StoryEndingCard,
} from "../world/shared-types-helpers.js";
import { STORY } from "../world/shared-types-helpers.js";
import { applyNPCState } from "../world/npc-state.js";
import { HEART_TINT } from "../scenes/shared.js";
import { DARK, FINALE } from "./midnight-field/state.js";
import { epilogue, sparkList } from "./epilogue.js";

export async function endGame(kind: StoryEnding): Promise<void> {
  G.ending = kind;
  G.q.main = 17;
  G.flags.noTravel = false;
  FINALE.battle = null;
  COMBAT.calm = false;
  await wait(1.2);
  UI.fade(1, 2.2);
  await wait(2.4);
  AUDIO.forcedMood = "end";
  UI.showEnding(ENDINGS[kind]());
  applyMorning();
  saveGame(true);
}
export function applyMorning(): void {
  CLOCK.frozen = false;
  TIME.h = 6.5;
  DARK.k = DARK.to = 0;
  for (const e of COMBAT.enemies) if (e.alive) killEnemy(e, true);
  COMBAT.boss = null;
  COMBAT.calm = false;
  FINALE.ring.length = 0;
  if (STORY.hart) STORY.hart.g.visible = false;
  if (STORY.thomHeart) {
    STORY.thomHeart.parent?.remove(STORY.thomHeart);
    STORY.thomHeart = null;
  }
  for (const f of KFIRES) {
    if (["ghost", "wisp", "gloam"].includes(f.kind)) continue;
    if (
      f.wasLit ||
      G.fires[f.id] ||
      [
        "hearth_inn",
        "forge",
        "chapel",
        "cauldron",
        "hearth_bess",
        "wf_square",
        "bonfire",
      ].includes(f.id)
    )
      setFireLit(f, true, true);
  }
  if (G.ending === "wick") MAGIC.tint = HEART_TINT;
  if (G.ending === "newfire") {
    const bf: StoryFire = SITES.bonfire;
    if (bf.e) bf.e.color.set(0xfff0d0);
  }
  if (G.ending === "smallfire") SITES.bonfire.small = true;
  applyNPCState();
  for (const c of CHARS)
    if (c.id === "thom") {
      c.act = null;
      if (G.ending === "old" && G.sparks.length < 5) c.away = true;
    }
  teleportParty(0.5, 10.6, PI);
  fixPartyY();
  UI.updateTracker();
  setTimeout(() => {
    AUDIO.forcedMood = null;
  }, 30000);
}
const ENDINGS: Record<StoryEnding, () => StoryEndingCard> = {
  newfire: () => ({
    eyebrow: "The New Fire",
    title: "A Fire of Our Own",
    text: [
      `The heart went back to the Wood. At midnight every fire in Emberwick went out, every hearth and candle and lamp, and for one long breath the whole vale was dark.`,
      `Then Brakka struck his flint over the bonfire, and the sparks you had carried all night poured out of the lantern — ${sparkList()} — and they caught. A new fire, belonging to no one and to everyone, and Emberwick lit its lanterns from it one by one.`,
      `In the morning the Gloamwood was green at its edges for the first time in three hundred years. Thom’s hands were warm. Orrin bought him a hat.`,
      `Elowen walked into the Wood at sunrise. She waved once, without looking back, which Brakka said was very elvish of her.`,
      ...epilogue(),
      `Next Harvest Eve, nobody carried a stone. Everybody carried a spark.`,
    ],
  }),
  smallfire: () => ({
    eyebrow: "The Small Fire",
    title: "A Light the Size of a Candle",
    text: [
      `The heart went back to the Wood, and at midnight every fire in Emberwick went out.`,
      `Brakka struck his flint over the bonfire, and the few sparks you carried caught — barely. A flame the size of a candle, in the middle of a dark field, with a whole village around it holding its breath.`,
      `It was enough. Not for the bonfire, not that night. But they carried it home cupped in their hands, and by dawn there was a fire in the Goose's hearth, and by noon there were twelve, and by the first snow every chimney in Emberwick was smoking.`,
      `It was a hard winter. They spent most of it in each other's kitchens. Nobody minded as much as they expected to.`,
      ...epilogue(),
      `The Gloamwood was green again by spring, and Elowen with it.`,
    ],
  }),
  old: () => ({
    eyebrow: "The Old Fire",
    title: "The Twelfth Kindling",
    text: [
      `You gave the heart to Thom, and at midnight he held it, as he had eleven times before. Every fire in the vale guttered out, and every fire in the vale came back.`,
      `The Wood's great shape stood at the edge of the field until the bonfire roared, and then it came apart into a thousand cold shadows that drifted home toward the mountain.`,
      G.sparks.length >= 5
        ? `Thom saw the morning, wrapped in four blankets, with a spark from every hearth you had gathered held to his hands. He said it was the warmest he'd been in eleven years. He was lying, a little.`
        : `Thom did not see the morning. They buried him by the chapel, and Orrin stood at the grave all day in no hat at all.`,
      `Elowen was gone before dawn. She left her staff leaning against the bonfire's ashes. Orrin kept it, and never said why.`,
      ...epilogue(),
      `Emberwick is warm. The Gloamwood is cold. Next Harvest Eve, someone will hold the stone again.`,
    ],
  }),
  wick: () => ({
    eyebrow: "The Wick",
    title: "The Stranger Who Stayed",
    text: [
      `You held the heart yourself. It was colder than anything you had ever touched, and it did not freeze you — the fire loves a wick — but it did something slower. When midnight passed and the bonfire roared back, you found you could not let go of the lantern.`,
      `You stayed. You became Emberwick's Kindler, and then simply Emberwick's: the stranger who never left, who lights the lanterns at dusk, whose hands are always warm.`,
      `Thom grew old by the fire, and stopped shivering. Brakka stayed too, “to keep you in boots”.`,
      `Elowen went back into the cold Wood alone. Once a year, on Harvest Night, a wisp comes down out of the Gloamwood and sits on your windowsill until morning.`,
      ...epilogue(),
    ],
  }),
};
