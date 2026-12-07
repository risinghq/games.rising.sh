import type { CoreVec2 } from "../../core/shared.js";
import { PI } from "../../core/shared.js";
import type { ActorLook } from "../types.js";
import { Character } from "../character.js";
import { PARTY, player, setPlayer } from "../../registry/placement.js";

const PARTY_START: CoreVec2 = [-4.5, -14.8];

const HERO_LOOK: ActorLook = {
  skin: 0xe8b894,
  hair: 0x6a3a1e,
  hairStyle: "short",
  shirt: 0x7a5a3a,
  sleeve: 0x7a5a3a,
  pants: 0x4a3a2e,
  boots: 0x3a2618,
  cloak: 0x2f5a3a,
  hat: "hood",
  hatC: 0x2f5a3a,
  hip: "sword",
  back: "pack",
};

const BRAKKA_LOOK: ActorLook = {
  skin: 0xd8a07a,
  hair: 0xb8562a,
  beard: "long",
  build: "dwarf",
  shirt: 0x7a2a22,
  mail: true,
  pants: 0x4a3a2a,
  boots: 0x2a2018,
  hat: "helmet",
  horns: true,
  back: "axe",
  belt: 0x5a3a1e,
};

const ELOWEN_LOOK: ActorLook = {
  skin: 0xf0d2b8,
  hair: 0xe8e0c8,
  hairStyle: "long",
  ears: "elf",
  build: "tall",
  shirt: 0x3a4a8a,
  sleeve: 0x3a4a8a,
  dress: 0x2a3a6a,
  boots: 0x3a2a3a,
  cloak: 0x5a3a7a,
  item: "staff",
  belt: 0xc79b3e,
};

// How far behind the player each companion trails.
const BRAKKA_FOLLOW_DISTANCE = 1.7;
const ELOWEN_FOLLOW_DISTANCE = 3.3;

export function spawnParty(): void {
  const [startX, startZ] = PARTY_START;

  setPlayer(
    new Character({
      id: "player",
      name: "You",
      x: startX,
      z: startZ,
      face: PI,
      look: HERO_LOOK,
      r: 0.34,
      talk: false,
      free: true,
    }),
  );
  player.act = null;

  const brakka = new Character({
    id: "brakka",
    name: "Brakka",
    title: "Dwarf · Axe-for-hire",
    x: startX + 1.3,
    z: startZ + 1.6,
    face: PI,
    look: BRAKKA_LOOK,
    r: 0.32,
    free: true,
    lines: [
      "Lead on. I'll be right behind you. Well — slightly behind, and a bit below.",
      "If anything in this village needs hitting, I'm your dwarf.",
      "Never trusted magic. Very handy, though.",
    ],
  });

  const elowen = new Character({
    id: "elowen",
    name: "Elowen",
    title: "Elven mage",
    x: startX - 1.2,
    z: startZ + 2.4,
    face: PI,
    look: ELOWEN_LOOK,
    r: 0.3,
    act: "staff",
    free: true,
    lines: ["After sundown my staff will light the way. Stay close."],
  });

  PARTY.push(player, brakka, elowen);
  brakka.follow = BRAKKA_FOLLOW_DISTANCE;
  elowen.follow = ELOWEN_FOLLOW_DISTANCE;
}
