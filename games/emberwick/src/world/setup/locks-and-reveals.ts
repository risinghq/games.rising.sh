// ---- setup: fires that wait for the story, and what the player discovers by walking up -------------------------------------------
import { SITES } from "../../regions/region-types-paths.js";
import { UG, UGP } from "../../under/state.js";
import { G, q } from "../../state.js";
import { REVEALS } from "../../magic/magic-types-config.js";
import { fireById, setFireLit } from "../../magic/fire/index.js";
import { LOCKED_MSG } from "../../magic/fire/kindling.js";
import { dispelCryptWall } from "../barrow.js";

const HOLLOW_BRAZIER_COUNT = 4,
  KINDLING_STONE_COUNT = 7;

const CRYPT_WALL_REVEAL = { radius: 2.5, threshold: 0.8 },
  INVISIBLE_HAT_REVEAL = { radius: 1, threshold: 0.6 },
  ALTAR_REVEAL = { radius: 2, threshold: 0.6 };

export function lockFires(): void {
  const bonfire = fireById("bonfire");
  if (bonfire) bonfire.locked = "midnight";
  LOCKED_MSG.bonfire = () =>
    q("main") < 15
      ? "The Kindling bonfire is for midnight, and for the Hearthstone."
      : "Not yet. Midnight.";

  const hollowMessage = () =>
    "A cold brazier, full of grey ash. It will take fire once the Hollow wakes.";
  LOCKED_MSG.hollow0 =
    LOCKED_MSG.hollow1 =
    LOCKED_MSG.hollow2 =
    LOCKED_MSG.hollow3 =
      hollowMessage;
  for (let k = 0; k < HOLLOW_BRAZIER_COUNT; k++) {
    const brazier = fireById("hollow" + k);
    if (brazier) brazier.locked = "hollowAwake";
  }
  for (let k = 0; k < KINDLING_STONE_COUNT; k++) {
    const stone = fireById("stone" + k);
    if (stone) stone.puzzle = k;
  }
  const orrinCamp = fireById("camp_orrin");
  if (orrinCamp) orrinCamp.locked = "campOpen";
  LOCKED_MSG.camp_orrin = () =>
    "A cold campfire, a bedroll, an empty biscuit tin. Somebody camped here for days, and left in a hurry.";
}

export function lightSquareWayfire(): void {
  const wayfire = fireById("wf_square");
  if (wayfire) setFireLit(wayfire, true, true);
}

export function addStoryReveals(): void {
  REVEALS.push({
    x: UGP.cryptWall.x,
    z: UGP.cryptWall.z,
    r: CRYPT_WALL_REVEAL.radius,
    show(k: number): void {
      if (
        k > CRYPT_WALL_REVEAL.threshold &&
        UG.zone === "crypt" &&
        !G.flags.cryptWall
      )
        dispelCryptWall();
    },
  });
  REVEALS.push({
    x: UGP.hatInvisible.x,
    z: UGP.hatInvisible.z,
    r: INVISIBLE_HAT_REVEAL.radius,
    show(k: number): void {
      if (k > INVISIBLE_HAT_REVEAL.threshold && UG.zone === "vault")
        G.flags.sawInvisible = true;
    },
  });
  REVEALS.push({
    x: SITES.altar.x,
    z: SITES.altar.z,
    r: ALTAR_REVEAL.radius,
    show(k: number): void {
      if (k > ALTAR_REVEAL.threshold) G.flags.readAltar = true;
    },
  });
}
