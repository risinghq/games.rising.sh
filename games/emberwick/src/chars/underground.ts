// ---- folk under the village ---------------------------------------------------------------------
import { PI, R, TAU, rnd } from "../core/shared.js";
import type { CoreVec3 } from "../core/shared.js";
import { UGP } from "../under/state.js";
import type { ActorNpcSpec } from "./types.js";
import { Character } from "./character.js";
import { makeAnimal } from "./animals.js";
import { Troll } from "./troll.js";

export function spawnUnderground(): void {
  const npc = (o: ActorNpcSpec) => new Character({ ug: true, ...o });
  if (UGP.dunstan)
    npc({
      id: "dunstan",
      name: "Dunstan",
      title: "Cellarman",
      x: UGP.dunstan.x,
      z: UGP.dunstan.z,
      y: UGP.dunstan.y,
      face: PI,
      act: "candle",
      look: {
        skin: 0xe0b08a,
        hair: 0x6a4a2a,
        hairStyle: "bald",
        beard: "full",
        beardC: 0x7a5a3a,
        build: "stout",
        shirt: 0xd8ccb0,
        sleeve: 0xd8ccb0,
        apron: 0x6a4a2a,
        pants: 0x4a3a2a,
        item: "candle",
      },
      lines: [
        "Dunstan. I keep the cellar. Forty barrels of cider, nineteen of ale, and one Marta says not to ask about.",
        "That wine rack has always stood open like that. Nothing behind it. Just a draught. A very long, very old draught.",
        "Mind the stairs going back up. Fourth step's loose. Fifth step's looser.",
      ],
      amb: ["...thirty-eight, thirty-nine...", "Where did I put that cheese?"],
    });
  const [dx, dz] = [-17.4, -26.0];
  npc({
    id: "nettle",
    name: "Nettle",
    title: "Smuggler · off duty",
    x: dx - 1.95,
    z: dz + 1.1,
    y: UGP.DY,
    face: PI / 2,
    pose: "sit",
    sitY: 0.47,
    act: "drink",
    look: {
      skin: 0xd8a888,
      hair: 0x2a1a12,
      hairStyle: "pony",
      build: "slim",
      shirt: 0x3a3a2a,
      sleeve: 0x3a3a2a,
      pants: 0x2a2a2a,
      cloak: 0x2a2a30,
      hat: "hood",
      hatC: 0x2a2a30,
      item: "mug",
    },
    lines: [
      "You didn't see me, I didn't see you. Lovely arrangement.",
      "East tunnel runs up to the inn cellar. West goes under the wizard's tower. North...",
      "...north is where the snoring comes from. We stopped going north.",
      "We used to bring brandy down off the mountain through that cave. Then something big moved in and ate the delivery. And the mule.",
    ],
    amb: ["*shuffles cards*", "Raise you a copper."],
  });
  if (UGP.imp)
    npc({
      id: "fizz",
      name: "Fizzwick",
      title: "Bound imp",
      x: UGP.imp.x,
      z: UGP.imp.z,
      y: UGP.imp.y,
      face: PI * 1.25,
      act: "wave",
      r: 0.25,
      look: {
        skin: 0xb8402a,
        hair: 0x1a0a08,
        hairStyle: "bald",
        build: "child",
        shirt: 0xb8402a,
        sleeve: 0xb8402a,
        pants: 0x3a1410,
        boots: 0x8a2a1a,
        belt: 0x1a0a08,
        ears: "elf",
        horns: true,
        tail: true,
        brow: 0x1a0a08,
      },
      lines: [
        "Psst! You! Open the cage and I'll grant you three wishes!",
        "Fine. Two wishes. One and a half. A strongly worded suggestion?",
        'Orrin calls me "a lesson in reading the small print". The small print was VERY small.',
      ],
      amb: ["Let me ouuut!", "Psst!", "I can see you!"],
    });
  if (UGP.troll) new Troll(UGP.troll);
}
export function spawnUgAnimals(): void {
  const ratRuns: [CoreVec3, CoreVec3][] = [
    ...(UGP.ratRuns || []),
    [UGP.cellarRats[0], UGP.cellarRats[1]],
    [UGP.cellarRats[2], UGP.cellarRats[3]],
  ];
  for (const run of ratRuns) {
    const a = makeAnimal("rat", true);
    a.run = run;
    a.dir = 1;
    a.x = run[0][0];
    a.z = run[0][1];
    a.y = run[0][2];
    a.wait = rnd(0, 3);
    a.t = rnd(0, 5);
  }
  for (const [x, z, y, r] of UGP.bats || []) {
    const a = makeAnimal("bat", true);
    a.orbit = {
      x,
      z,
      y,
      r,
      sp: rnd(1.2, 1.9) * (R() < 0.5 ? 1 : -1),
      a: rnd(0, TAU),
      ph: rnd(0, 6),
    };
    a.t = rnd(0, 5);
  }
  if (UGP.sheepPen) {
    const [x0, z0, x1, z1] = UGP.sheepPen;
    const a = makeAnimal("sheep", true);
    a.area = [x0, z0, x1, z1];
    a.x = (x0 + x1) / 2;
    a.z = (z0 + z1) / 2;
    a.ry = 1;
    a.floorY = UGP.F;
    a.y = UGP.F;
    a.t = 0;
  }
}
