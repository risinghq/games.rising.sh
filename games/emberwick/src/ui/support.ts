import { V3 } from "../core/shared.js";
import { groundAt } from "../core/terrain/ground.js";
import { UG } from "../under/state.js";
import type { ActorEntity } from "../chars/types.js";
import { PARTY, player } from "../chars/population/placement.js";
import { NIGHT } from "../systems/lighting/light-pool.js";
import { CAM } from "../systems/camera.js";
import { G, q } from "../state.js";

export const _pv2 = new V3();
export function fixPartyY() {
  for (const c of PARTY) {
    c.y = groundAt(c.x, c.z, player.y + 0.5).h;
    c.smoothY = c.y;
  }
  CAM.tgt.y = player.y + 1;
}

export const BANTER: Record<string, string[]> = {
  inn: [
    "Ale! Finally, a building with priorities.",
    "Woodsmoke, cider and stew. Even worried, this place is warm.",
  ],
  smithy: [
    "Ahh. Proper heat. Smell that? Craftsmanship.",
    "Too loud. Too hot. I will admire it from here.",
  ],
  tower: [
    "Wizards. Never trust a man with more than three hats.",
    "Orrin’s tower. It smells of ink and burnt sugar. Just as he… as I imagined.",
  ],
  chapel: [
    "I’ll wait by the door. Quietly. Ish.",
    "The glass sings when the light comes through.",
  ],
  bakery: [
    "If anyone asks, I was never here and neither were these buns.",
    "Oh. Cinnamon.",
  ],
  store: [
    "Do they sell beard oil? Asking for me.",
    "Moonpetal oil! …at those prices they can keep it.",
  ],
  weaver: [
    "Cosy. Mind your head, tall folk.",
    "Look at that loom. Such patience.",
  ],
  fisher: [
    "Smells of river and old boots.",
    "Nets, oars and a very stubborn stove.",
  ],
  farm: [
    "Smells of apples and wet dog. Lovely.",
    "A cold hearth in a farmhouse. That is the saddest thing I know.",
  ],
  barn: [
    "Hay. Everywhere. In my beard, already.",
    "Something small was hiding in here. Two somethings.",
  ],
  hesk: [
    "Don’t touch the jars. Any of them. I mean it.",
    "It smells like the fen, bottled.",
  ],
  cellar: [
    "Now THIS is a cellar. I could live here.",
    "Barrels, bottles… and is that wine rack hiding a door?",
  ],
  tunnels: [
    "Mind your heads. Mine fits fine.",
    "Smugglers’ tunnels. You can smell the brandy in the walls.",
  ],
  den: [
    "Cards, coin and a warm mug. Someone left in a hurry.",
    "…or someone is still here.",
  ],
  vault: [
    "Don’t touch the circle. Don’t touch anything.",
    "The cradle is empty. You can feel where it was, like a missing tooth.",
  ],
  cave: [
    "Shh! Troll. A big one. Nobody wake him.",
    "The missing pumpkins… and the missing sheep.",
  ],
  crypt: [
    "Dead people. Old dead people. I’ll be over here.",
    "The founders. Every stone here is cold but one.",
  ],
};
const IDLE_UG: Record<string, string[]> = {
  brakka: [
    "Proper stone overhead. Feels like home.",
    "If that troll wakes up, I’m blaming the elf.",
    "Smell that? Old brandy and older mud.",
    "Tunnels! Now we’re talking.",
  ],
  elowen: [
    "Walk softly. Some things down here are better left sleeping.",
    "The way back up is behind us. I am only mentioning it.",
    "Listen. Water, somewhere. And breathing.",
  ],
};
export function idleLines(c: ActorEntity) {
  if (UG.zone) return IDLE_UG[c.id!] || [];
  const m = q("main"),
    L: string[] = [];
  if (c.id === "brakka") {
    L.push(
      "Are we standing here for a reason?",
      "My beard is getting cold.",
      "I could eat a whole pumpkin. Raw.",
    );
    if (G.flags.lantern && G.flame < 2)
      L.push("Your lantern’s low. Find a fire, there’s a good wick.");
    if (m >= 5 && !G.flags.axeKindled)
      L.push(
        "Hilda said she’d put fire in my axe. I am thinking about it a great deal.",
      );
    if (m >= 10)
      L.push(
        "Tall, pale and full of secrets. I knew it. I said nothing, but I knew it.",
      );
    if (G.sparks.length >= 3)
      L.push(
        `That’s ${G.sparks.length} sparks in your lantern now. You’re collecting friends like I collect splinters.`,
      );
  } else if (c.id === "elowen") {
    L.push(
      "The cold is coming down off the mountain early tonight.",
      "Your lantern burns cleaner than most. Interesting.",
    );
    if (m < 3)
      L.push(
        "Orrin’s wards are on every door of that tower. Old work. Kind work.",
      );
    if (m >= 6 && m < 10)
      L.push("…Forgive me. I am only cold. I am always cold.");
    if (m >= 10)
      L.push(
        "Thank you for still walking beside me.",
        "The Wood is listening. It has been listening for three hundred years.",
      );
    if (NIGHT > 0.6 && !G.spells.flare)
      L.push("After dark the gloam come. We will want more than candle-light.");
  }
  return L;
}
