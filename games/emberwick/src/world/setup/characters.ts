// ---- setup: the characters who are not placed by the area text ---------------------------------------------------------------------
import { DEG, PI } from "../../core/shared.js";
import { SITES } from "../../regions/region-types-paths.js";
import { UGP } from "../../under/state.js";
import { V } from "../../village/state.js";
import { Character } from "../../chars/character.js";
import { makeEcho } from "../../magic/reveal-and-memories.js";
import type {
  StoryCharacter,
  StoryXYZ,
} from "../../story/types-and-helpers.js";
import { N } from "../../story/types-and-helpers.js";
import { putAt, remember } from "../shared-types-helpers.js";

const ORRIN_COCOON_FACE = PI * 0.9;

const HESK_HUT_SPOT = { across: 0.6, along: -0.9 },
  HESK_FACE_OFFSET = PI * 0.15;

const ADA_TOMB_OFFSET = { x: -0.2, z: 1.4 };

// Orrin is not in his tower: he is in a cocoon of gloam at the foot of the great tree.
export function placeOrrinInCocoon(): void {
  const orrin = N("orrin");
  if (!orrin) return;
  orrin.talkable = false;
  orrin.act = null;
  putAt(orrin, SITES.cocoon.x, SITES.cocoon.z, ORRIN_COCOON_FACE, {
    pose: "kneel",
  });
  remember(orrin);
}

// Mother Hesk, in her hut on the fen.
export function spawnMotherHesk(): void {
  const hut = V.hesk;
  const spot: StoryXYZ = hut.localY(
    HESK_HUT_SPOT.across,
    hut.levels[0]!,
    HESK_HUT_SPOT.along,
  );
  const hesk = new Character({
    id: "hesk",
    name: "Mother Hesk",
    title: "Wisp-wife of the fen",
    x: spot.x,
    z: spot.z,
    y: spot.y,
    face: (hut.s.rot ?? 0) * DEG + HESK_FACE_OFFSET,
    act: "stir",
    b: hut,
    f: 0,
    look: {
      skin: 0xd8b49a,
      hair: 0xe0dcd0,
      hairStyle: "long",
      build: "slim",
      shirt: 0x4a5a3a,
      sleeve: 0x4a5a3a,
      dress: 0x3a4a2e,
      cloak: 0x5a6a4a,
      hat: "hood",
      hatC: 0x5a6a4a,
      item: "ladle",
      boots: 0x3a2e22,
    },
    amb: ["*stir stir*", "Don’t touch the jars.", "Hmph."],
  });
  remember(hesk);
}

// Ada waits in her barrow, unseen until her candles are lit.
export function spawnAdaEcho(): void {
  const tomb: StoryXYZ = UGP.adaTomb;
  const ada: StoryCharacter = makeEcho({
    id: "ada",
    name: "Ada Emberwick",
    title: "The first Kindler",
    x: tomb.x + ADA_TOMB_OFFSET.x,
    z: tomb.z + ADA_TOMB_OFFSET.z,
    y: tomb.y,
    face: PI,
    ug: true,
    look: {
      skin: 0xd8c8b8,
      hair: 0x5a4a3a,
      hairStyle: "braids",
      shirt: 0x5a5a6a,
      sleeve: 0x5a5a6a,
      dress: 0x4a4a5a,
      cloak: 0x3a3a4a,
      item: "candle",
    },
  });
  ada.talkable = true;
  ada.away = true;
  ada.ug = true;
  ada.ghost = true;
  remember(ada);
  ada.spawn!.away = true;
}
