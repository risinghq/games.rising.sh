// ---- folk: colour palettes, role looks and greetings ----------------------------------------------------------------------------
import type * as THREE from "three";

export const SKINS = [
  0xe8c0a0, 0xe0b08a, 0xd8a888, 0xc89070, 0xb87a58, 0x8a5a3a, 0xf0d2b8,
];
export const HAIRS = [
  0x2a1a12, 0x4a2e1e, 0x6a3a1e, 0x8a5a2a, 0xd8a040, 0x5a5a5a, 0xd8d4cc,
  0xa8442a,
];
export const CLOTHS = [
  0x6a4a3a, 0x8a3a3a, 0x3a5a6a, 0x5a7a4a, 0x8a6a2a, 0x6a4a6a, 0x4a6a8a,
  0x7a5a3a, 0x8a2a4a,
];
export const NPC_HAIR_STYLES = [
  "short",
  "short",
  "long",
  "bun",
  "pony",
  "braids",
];
export const NPC_PANTS = [0x4a3a2e, 0x3a3a3a, 0x5a4a3a, 0x3a3028];
export const NPC_BOOTS = [0x3a2a1e, 0x2a2018];
export const NPC_RANDOM_HATS = ["cap", "kerchief", "hood"];

export type EditorLook = Record<
  string,
  string | number | boolean | THREE.Color | undefined
>;

// What each role wears and carries. Fields a role leaves out are drawn at random from the palettes.
export const NPC_LOOKS: Record<string, EditorLook> = {
  villager: {},
  farmer: { hat: "straw", item: "pitchfork", beard: "full", pants: 0x5a4a3a },
  guard: {
    hat: "helmet",
    item: "spear",
    mail: true,
    shirt: 0x7a2a22,
    beard: "mustache",
  },
  elder: {
    hairStyle: "bald",
    beard: "full",
    hair: 0xe8e4dc,
    beardC: 0xf0ece4,
    cloak: 0x6a2a2a,
    dress: 0x3a2a4a,
  },
  child: { build: "child" },
  smith: { build: "stout", apron: 0x3a2a1e, item: "hammer", sleeve: "skin" },
  baker: {
    build: "stout",
    apron: 0xf4efe4,
    hat: "chef",
    shirt: 0xe8dcc8,
    dress: 0x8a5a2a,
  },
  wizard: {
    build: "tall",
    hat: "wizard",
    hatC: 0x3a2a7a,
    beard: "long",
    hair: 0xe8e8f0,
    item: "staff",
    shirt: 0x3a2a6a,
    dress: 0x2a1e5a,
  },
  fisher: {
    hat: "cap",
    hatC: 0x2a3a4a,
    item: "rod",
    shirt: 0x3a5a6a,
    beard: "full",
  },
  bard: {
    hat: "cap",
    hatC: 0x8a2a4a,
    chest: "lute",
    shirt: 0x8a2a4a,
    sleeve: 0xd8c8a8,
    hairStyle: "pony",
  },
  traveller: {
    hat: "hood",
    hatC: 0x4a5a3a,
    cloak: 0x4a5a3a,
    back: "pack",
    item: "staff",
  },
  monk: {
    hat: "hood",
    hatC: 0x6a5a4a,
    dress: 0x6a5a4a,
    shirt: 0x6a5a4a,
    item: "candle",
  },
  noble: {
    cloak: 0x5a2a6a,
    shirt: 0x7a3a8a,
    sleeve: 0xe8dcc8,
    hip: "sword",
    beard: "mustache",
  },
  witch: {
    hat: "wizard",
    hatC: 0x2a2a2a,
    dress: 0x2a2a3a,
    shirt: 0x3a2a3a,
    hairStyle: "long",
    hair: 0x2a2a2a,
    item: "staff",
  },
};

export const NPC_HELLO: Record<string, string[]> = {
  villager: ["Evening.", "Lovely night for it."],
  farmer: ["Fine weather for the harvest.", "Mind the furrows."],
  guard: ["Move along, traveller.", "All quiet. So far."],
  elder: ["When I was young, this was all fields."],
  child: ["You can’t catch me!"],
  smith: ["Mind the sparks."],
  baker: ["Bread’s still warm."],
  wizard: ["Hmm? Ah. A visitor."],
  fisher: ["Shh. You’ll scare the fish."],
  bard: ["♪ la la la ♪"],
  traveller: ["Long road behind me. Longer one ahead."],
  monk: ["Peace to you."],
  noble: ["Do you know who I am?"],
  witch: ["Don’t touch the cauldron, dear."],
};
