import type { CoreVec2 } from "../../core/shared.js";
import { PI } from "../../core/shared.js";
import { DOCK } from "../../village/state.js";
import type { ActorLook } from "../types.js";
import { Character } from "../character.js";
import {
  patrolling,
  playingTag,
  pushedOutward,
  seated,
} from "../../registry/placement.js";
import { spawnParty } from "./party.js";
import { spawnInnFolk } from "./inn-folk.js";
import {
  spawnChapelAndWeaverFolk,
  spawnShopFolk,
  spawnSmith,
  spawnTowerFolk,
} from "./workshop-folk.js";

const GROCER_STALL: CoreVec2 = [-5.6, 5.2];
// How far from the stall the grocer stands, further out from the fountain.
const GROCER_OFFSET_FROM_STALL = 0.45;

// Pip and Nell differ only in colouring.
function kidLook(hair: number, hairStyle: string, shirt: number): ActorLook {
  return {
    skin: 0xe8c0a0,
    hair,
    hairStyle,
    build: "child",
    shirt,
    pants: 0x4a3a2e,
    dress: hairStyle === "braids" ? shirt : undefined,
  };
}

function spawnGuard(): void {
  const start: CoreVec2 = [-11, 4.4];
  new Character({
    id: "rook",
    name: "Captain Rook",
    title: "Town guard",
    x: start[0],
    z: start[1],
    face: -PI / 2,
    act: "spear",
    ...patrolling([start, [-27, 7.0], [-38, 8.0], [-27, 7.0]]),
    look: {
      skin: 0xd8a080,
      hair: 0x2a2a2a,
      beard: "mustache",
      shirt: 0x7a2a22,
      mail: true,
      pants: 0x3a3028,
      hat: "helmet",
      item: "spear",
    },
    lines: [
      "Keep your companions close after dark, traveller.",
      "There's a troll asleep in the cave up on the mountain. Grumblethorn. Snores like a rockslide. Let him lie.",
      "Quiet patrol. Lost goats, loud bards, a missing sheep. The usual.",
    ],
    amb: ["Evening.", "Move along."],
  });
}

function spawnKids(): void {
  new Character({
    id: "pip",
    name: "Pip",
    title: "Village kid",
    x: 4,
    z: 0,
    mode: "circle",
    circle: playingTag(0),
    look: kidLook(0xd8a040, "short", 0x3a6a8a),
    lines: ["You can't catch us!", "Nell cheats. Don't tell her I said that."],
    amb: ["Can't catch me!", "Tag!"],
  });

  new Character({
    id: "nell",
    name: "Nell",
    title: "Village kid",
    x: -4,
    z: 0,
    mode: "circle",
    circle: playingTag(0.9),
    look: kidLook(0x6a3a1e, "braids", 0x8a3a5a),
    lines: [
      "Tag! You're it!",
      "The lanterns come on at dusk. It's the best bit.",
    ],
    amb: ["You're it!", "Wait up!"],
  });
}

function spawnGreta(): void {
  const [stallX, stallZ] = GROCER_STALL;
  const [grocerX, grocerZ] = pushedOutward(
    GROCER_STALL,
    GROCER_OFFSET_FROM_STALL,
  );
  new Character({
    id: "greta",
    name: "Greta",
    title: "Grocer",
    x: grocerX,
    z: grocerZ,
    face: Math.atan2(-stallX, -stallZ),
    look: {
      skin: 0xd8a888,
      hair: 0x8a6a4a,
      hairStyle: "bun",
      build: "stout",
      shirt: 0x6a8a4a,
      dress: 0x5a4a3a,
      apron: 0xe8dcc8,
      hat: "kerchief",
      hatC: 0xb83a30,
    },
    lines: [
      "Apples! Three for a copper! Pumpkins, two for a smile!",
      "Best view of the lanterns is right here by the fountain.",
    ],
    amb: ["Apples! Three for a copper!", "Fresh pumpkins!"],
  });
}

function spawnFarmerWil(): void {
  new Character({
    id: "wil",
    name: "Farmer Wil",
    title: "Pumpkin grower",
    x: -26.3,
    z: 21.6,
    face: -2.4,
    act: "carry",
    look: {
      skin: 0xc89070,
      hair: 0x6a5a4a,
      beard: "full",
      shirt: 0x8a8a5a,
      pants: 0x5a4a3a,
      hat: "straw",
      item: "pitchfork",
    },
    lines: [
      "Biggest pumpkin contest is tomorrow. Mine's the one I'm not telling you about.",
      "Something's been stealing my pumpkins. Big footprints. VERY big footprints, heading up the mountain.",
      "That scarecrow's name is Gerald. He's doing his best.",
    ],
  });
}

function spawnNed(): void {
  new Character({
    id: "ned",
    name: "Ned",
    title: "Fisherman",
    x: 43.7,
    z: 28,
    y: DOCK.y,
    face: PI / 2,
    ...seated(0.12),
    act: "fish",
    look: {
      skin: 0xc89070,
      hair: 0x5a5a5a,
      beard: "full",
      beardC: 0x7a7a7a,
      shirt: 0x3a5a6a,
      pants: 0x4a4a3a,
      hat: "cap",
      hatC: 0x2a3a4a,
      item: "rod",
    },
    lines: [
      "Shh. You'll scare the fish. And the fish are already very nervous.",
      "Caught a boot this morning. Left boot. Still waiting on the right one.",
    ],
    amb: ["Bite... bite... no."],
  });
}

function spawnHob(): void {
  const hobStart: CoreVec2 = [5.5, 8.0];
  new Character({
    id: "hob",
    name: "Hob",
    title: "Villager",
    x: hobStart[0],
    z: hobStart[1],
    ...patrolling([hobStart, [11.6, 11.0], [14.6, 14.8], [11.6, 11.0]]),
    act: "carry",
    look: {
      skin: 0xe0b08a,
      hair: 0x3a2a1e,
      shirt: 0x8a6a2a,
      pants: 0x4a3a2e,
      hat: "cap",
      hatC: 0x5a3a2a,
      item: "basket",
    },
    lines: [
      "Off to Mira's for a pumpkin loaf. Don't tell my wife.",
      "Have you seen the windmill across the river? Lovely at sunset.",
    ],
  });
}

function spawnElderThom(): void {
  new Character({
    id: "thom",
    name: "Elder Thom",
    title: "Village elder",
    x: -8.4,
    z: -4.0,
    face: Math.atan2(-0.8, -0.6),
    look: {
      skin: 0xe0b8a0,
      hair: 0xe8e4dc,
      hairStyle: "bald",
      beard: "full",
      beardC: 0xf0ece4,
      shirt: 0x4a3a5a,
      dress: 0x3a2a4a,
      cloak: 0x6a2a2a,
    },
    lines: [
      "Festival notice: lanterns lit at dusk, pie judging at noon, and absolutely no more goat races.",
      "And will somebody please ask whoever is snoring under the mountain to keep it down during the speeches.",
      "Welcome to Emberwick, traveller. Wander where you like. Every door is open for the Harvest Festival.",
    ],
  });
}

function spawnVillagers(): void {
  spawnGreta();
  spawnFarmerWil();
  spawnNed();
  spawnHob();
  spawnElderThom();
}

// Characters are created in this order, which fixes their order in CHARS.
export function spawnPeople(): void {
  spawnParty();
  spawnInnFolk();
  spawnSmith();
  spawnTowerFolk();
  spawnShopFolk();
  spawnChapelAndWeaverFolk();
  spawnGuard();
  spawnKids();
  spawnVillagers();
}
