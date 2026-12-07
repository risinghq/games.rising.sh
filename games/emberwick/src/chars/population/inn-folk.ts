import type { CoreVec2 } from "../../core/shared.js";
import { PI } from "../../core/shared.js";
import { V } from "../../village/state.js";
import { Character } from "../character.js";
import {
  heightAboveFloor,
  placeInBuilding,
  seatAroundTable,
  seated,
} from "../../registry/placement.js";

const INN_TABLE: CoreVec2 = [-2.9, 1.5];
const INN_TABLE_SEAT_RADIUS = 0.98;
const INN_TABLE_SEAT_ANGLE = 0.4;

export function spawnInnFolk(): void {
  const inn = V.inn;

  new Character({
    id: "marta",
    name: "Marta",
    title: "Innkeeper",
    ...placeInBuilding(inn, { floor: 0, x: -3.8, z: -3.85 }),
    act: "wipe",
    look: {
      skin: 0xe8b090,
      hair: 0xa8442a,
      hairStyle: "bun",
      build: "stout",
      shirt: 0xe8dcc8,
      sleeve: 0xe8dcc8,
      dress: 0x4a6a3a,
      apron: 0xf4efe4,
      boots: 0x3a2a1e,
    },
    lines: [
      "Welcome to the Gilded Goose, love! Hot cider's on the hob, and the stew is only slightly haunted.",
      "Rooms are up the stairs at the back. Mind the creaky one, fourth from the top.",
      "If you're after the good cider, Dunstan's down in the cellar. Stairs by the back wall.",
      "Hot cider, on the house tonight.",
    ],
    amb: ["Cider's hot!", "Who ordered the stew?"],
  });

  const fennickSeat = seatAroundTable(
    INN_TABLE,
    INN_TABLE_SEAT_RADIUS,
    INN_TABLE_SEAT_ANGLE,
  );
  new Character({
    id: "fennick",
    name: "Old Fennick",
    title: "Regular",
    ...placeInBuilding(inn, { floor: 0, ...fennickSeat }),
    ...seated(0.5),
    act: "drink",
    look: {
      skin: 0xd8a888,
      hair: 0xd8d4cc,
      hairStyle: "bald",
      beard: "full",
      beardC: 0xe0dcd4,
      shirt: 0x5a4a6a,
      pants: 0x3a3a3a,
      item: "mug",
    },
    lines: [
      "Sixty harvests I've sat on this stool. Sixty! The stool's held up better than I have.",
      "In my day smugglers ran brandy under this very floor. Tunnels everywhere. Probably still are.",
      "Sixty Harvests. Never missed a Kindling.",
    ],
    amb: ["*hic*", "Another round!"],
  });

  new Character({
    id: "lyle",
    name: "Lyle",
    title: "Bard",
    ...placeInBuilding(inn, {
      floor: 0,
      x: -4.75,
      z: 1.1,
      face: -PI / 2 - 0.3,
    }),
    ...seated(0.52),
    act: "strum",
    look: {
      skin: 0xe8c0a0,
      hair: 0x2a1a12,
      hairStyle: "pony",
      shirt: 0x8a2a4a,
      sleeve: 0xd8c8a8,
      pants: 0x3a2a4a,
      hat: "cap",
      hatC: 0x8a2a4a,
      chest: "lute",
    },
    lines: [
      "Oh, the goose was gold and the ale was brown... I'm still working on the second verse.",
      "Every song needs an ending. Tonight's is still being written.",
    ],
    amb: ["♪ la la la ♪", "♪ the goose was gold... ♪"],
  });

  const upstairs = 1;
  new Character({
    id: "basil",
    name: "Sir Basil",
    title: "Sleeping guest",
    ...placeInBuilding(inn, { floor: upstairs, x: -5.3, z: -2.75 }),
    y: heightAboveFloor(inn, upstairs, 0.72),
    pose: "lie",
    lieYaw: 0,
    look: {
      skin: 0xe8b894,
      hair: 0x8a6a3a,
      beard: "mustache",
      shirt: 0xd8d0c0,
      sleeve: 0xd8d0c0,
      pants: 0x5a4a8a,
      boots: 0x5a4a8a,
    },
    lines: [
      "Zzz... five more minutes... the dragon can wait...",
      "...mmf... festival cider... never again...",
    ],
    amb: ["Zzz..."],
  });

  new Character({
    id: "quill",
    name: "Quill",
    title: "Travelling scribe",
    ...placeInBuilding(inn, { floor: upstairs, x: 3.1, z: 0.4 }),
    ...seated(0.47),
    act: "write",
    look: {
      skin: 0xc89070,
      hair: 0x1a1210,
      hairStyle: "short",
      shirt: 0x2a4a5a,
      pants: 0x3a3a3a,
      item: "quill",
    },
    lines: [
      "Writing to my sister about Emberwick. She'll never believe me.",
      "Room three has the best view. Of the stairwell, mostly.",
    ],
  });
}
