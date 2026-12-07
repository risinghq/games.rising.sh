// The blacksmith, the wizard's tower and the shops.
import { PI } from "../../core/shared.js";
import { V } from "../../village/state.js";
import { Character } from "../character.js";
import {
  heightAboveFloor,
  placeInBuilding,
  seated,
} from "../../registry/placement.js";
import { burst } from "../../systems/particles.js";

const ANVIL_SPARK_SPOT = { x: 3.2, y: 0.95, z: -0.85 };
const ANVIL_SPARK_COUNT = 14;

export function spawnSmith(): void {
  const hilda = new Character({
    id: "hilda",
    name: "Hilda",
    title: "Blacksmith",
    ...placeInBuilding(V.smithy, { floor: 0, x: 3.2, z: -0.05, face: PI }),
    act: "hammer",
    look: {
      skin: 0xd09878,
      hair: 0x2a1a12,
      hairStyle: "braids",
      build: "stout",
      shirt: 0x6a4a3a,
      sleeve: 0xd09878,
      apron: 0x3a2a1e,
      pants: 0x3a3028,
      item: "hammer",
    },
    lines: [
      "Mind the sparks. They don't mind you.",
      "That forge has burned nine years straight. I'm not letting it go out for a festival.",
      "Your dwarf keeps eyeing my anvil. Tell him it's not for sale.",
    ],
    amb: ["*CLANG*", "*CLANG*"],
  });
  hilda.onStrike = () => {
    const spark = V.smithy.localY(
      ANVIL_SPARK_SPOT.x,
      ANVIL_SPARK_SPOT.y,
      ANVIL_SPARK_SPOT.z,
    );
    burst(spark.x, spark.y, spark.z, ANVIL_SPARK_COUNT);
  };
}

export function spawnTowerFolk(): void {
  const tower = V.tower;

  new Character({
    id: "orrin",
    name: "Archmage Orrin",
    title: "Wizard",
    ...placeInBuilding(tower, { floor: 2, x: 0.7, z: -0.9, face: -PI * 0.75 }),
    act: "read",
    look: {
      skin: 0xe0b898,
      hair: 0xe8e8f0,
      beard: "long",
      beardC: 0xf0f0f4,
      build: "tall",
      shirt: 0x3a2a6a,
      sleeve: 0x3a2a6a,
      dress: 0x2a1e5a,
      hat: "wizard",
      hatC: 0x3a2a7a,
      item: "book",
      boots: 0x2a1e3a,
    },
    lines: [
      "A visitor who climbed all three floors! Notice how each floor above you tucks itself away until you arrive? Simple courtesy.",
      "I have a hat for every occasion. Several, for some.",
      "The stars over Emberwick are worth the climb.",
      "My undercroft lies beneath the lab. Mind the circle, and do not, under any circumstances, open the cage.",
    ],
  });

  new Character({
    id: "pell",
    name: "Pell",
    title: "Apprentice",
    ...placeInBuilding(tower, { floor: 0, x: 0.35, z: 0.5, face: PI }),
    act: "stir",
    look: {
      skin: 0xe8c0a0,
      hair: 0xd8a040,
      hairStyle: "short",
      build: "slim",
      shirt: 0x4a6a8a,
      sleeve: 0x4a6a8a,
      dress: 0x3a4a6a,
      item: "ladle",
    },
    lines: [
      "Don't touch the green one. Or the purple one. Actually, don't touch anything.",
      "Master Orrin is upstairs. Two flights. He says the climb is good for wizards.",
      "The stairs going down? The undercroft. I'm not allowed. You probably aren't either. ...Go on, then.",
    ],
    amb: ["*blub blub*"],
  });
}

export function spawnShopFolk(): void {
  const store = V.store;
  const bakery = V.bakery;

  new Character({
    id: "tobias",
    name: "Tobias",
    title: "Provisioner",
    ...placeInBuilding(store, { floor: 0, x: 1.45, z: -1.4, face: PI / 2 }),
    look: {
      skin: 0xe0b08a,
      hair: 0x5a5a5a,
      hairStyle: "short",
      beard: "mustache",
      beardC: 0x6a6a6a,
      build: "stout",
      shirt: 0x8a6a3a,
      sleeve: 0xe8dcc8,
      apron: 0x3a5a6a,
      pants: 0x3a3a3a,
    },
    lines: [
      "Tobias & Daughters: rope, lamp oil, pumpkin seeds and potions of questionable origin.",
      "My girls run things upstairs. I just count the coppers.",
    ],
  });

  new Character({
    id: "wren",
    name: "Wren",
    title: "Seamstress",
    ...placeInBuilding(store, { floor: 1, x: 1.3, z: -3.4, face: PI / 4 }),
    ...seated(0.52),
    act: "knit",
    look: {
      skin: 0xe8c0a0,
      hair: 0x6a3a1e,
      hairStyle: "braids",
      build: "slim",
      shirt: 0x8a3a3a,
      sleeve: 0xe8dcc8,
      dress: 0x6a2a2a,
      item: "needles",
    },
    lines: [
      "Sewing festival banners. Twelve down, forty to go.",
      "Papa says the lamps keep the gloam out of the village.",
    ],
  });

  new Character({
    id: "mira",
    name: "Mira",
    title: "Baker",
    ...placeInBuilding(bakery, { floor: 0, x: -2.2, z: 0.85 }),
    look: {
      skin: 0xc8906a,
      hair: 0x2a1a12,
      hairStyle: "bun",
      build: "stout",
      shirt: 0xe8dcc8,
      sleeve: 0xe8dcc8,
      dress: 0x8a5a2a,
      apron: 0xf4efe4,
      hat: "chef",
    },
    lines: [
      "Pumpkin loaf, fresh from the oven! Careful, it's hotter than gossip.",
      "I've been baking since before dawn. The oven never sleeps, so neither do I.",
    ],
    amb: ["Fresh bread!", "Pumpkin loaf!"],
  });
}

export function spawnChapelAndWeaverFolk(): void {
  const chapel = V.chapel;
  const weaver = V.weaver;

  new Character({
    id: "agnes",
    name: "Sister Agnes",
    title: "Chapel keeper",
    ...placeInBuilding(chapel, { floor: 0, x: 1.3, z: -5.4 }),
    y: heightAboveFloor(chapel, 0, 0.3),
    act: "candle",
    look: {
      skin: 0xe8c0a0,
      hair: 0x5a3a2a,
      dress: 0x2a2a3a,
      shirt: 0x2a2a3a,
      sleeve: 0x2a2a3a,
      hat: "veil",
      hatC: 0x2a2a3a,
      item: "candle",
    },
    lines: [
      "Light a candle for the harvest, traveller. The Harvest Moon rises tonight.",
      "The windows glow after sundown. Come back when the lanterns are lit.",
    ],
  });

  new Character({
    id: "tamsin",
    name: "Tamsin",
    title: "Villager",
    ...placeInBuilding(chapel, { floor: 0, x: 2.3, z: -1.65, face: PI }),
    ...seated(0.47),
    act: "pray",
    look: {
      skin: 0xd8a888,
      hair: 0x8a5a2a,
      hairStyle: "long",
      shirt: 0x5a7a4a,
      dress: 0x4a5a3a,
      hat: "kerchief",
      hatC: 0x8a3a3a,
    },
    lines: [
      "...and bless the bakers, and the brewers, and whoever keeps fixing the fountain...",
    ],
  });

  new Character({
    id: "bess",
    name: "Old Bess",
    title: "Weaver",
    ...placeInBuilding(weaver, {
      floor: 0,
      x: -1.75,
      z: 0.95,
      face: -PI / 2 + 0.35,
    }),
    ...seated(0.52),
    act: "knit",
    look: {
      skin: 0xe0b8a0,
      hair: 0xd8d4cc,
      hairStyle: "bun",
      shirt: 0x6a4a6a,
      sleeve: 0x6a4a6a,
      dress: 0x4a3a5a,
      hat: "kerchief",
      hatC: 0xa86a8a,
      item: "needles",
    },
    lines: [
      "Sit, sit. Mind the cat. There's always a cat.",
      "Fifty years at that loom. My fingers know the pattern better than I do.",
    ],
  });
}
