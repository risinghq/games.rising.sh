// ---- quest locators: where the journal arrow points for a stage -----------------------------------
// A stage's `at()` returns the spot to mark, or null for no arrow.
import { MOUTH, REG } from "../../core/terrain/layout.js";
import type { RegionPoint } from "../../vegetation/vegetation-types.js";
import { LAMPS, SITES } from "../../regions/region-types-paths.js";
import { UG, UGP } from "../../under/state.js";
import { V } from "../../village/state.js";
import { player } from "../../chars/population/placement.js";
import { CUT } from "../../systems/cutaway.js";
import { G } from "../../state.js";
import { fireById } from "../../magic/fire/index.js";
import type {
  StoryFire,
  StoryID,
  StoryPoint,
  StoryQuestAt,
} from "../types-and-helpers.js";
import { N, fireLit, near } from "../types-and-helpers.js";
import { nearestWispFire } from "../../world/fen-wisps.js";

const at = (x: number, z: number, ug = false): StoryPoint => ({ x, z, ug });

// A character, unless they have wandered off.
export const atC =
  (id: StoryID): StoryQuestAt =>
  () => {
    const c = N(id);
    return c && !c.away ? at(c.x, c.z, c.ug) : null;
  };

// A fire, lit or not.
export const atF =
  (id: StoryID): StoryQuestAt =>
  () => {
    const f: StoryFire | undefined = fireById(id);
    return f ? at(f.x, f.z, f.ug) : null;
  };

const PELL_TOWER_DOOR = { x: -30, z: -24.6 };
const UNDERCROFT_CANDLES_LOCAL: RegionPoint = [-2.55, 0];
const GOOSE_DOOR = { x: -4.5, z: -15.6 };

const GLOAMWOOD_NEAR_RANGE = 30;
const LONG_FIELD_NEAR_RANGE = 18;
const BONFIRE_WAITING_SPOT = { dx: -1.7, dz: 0.8 };
const LONG_FIELD_ROAD_SPOT = { dx: 15.5, dz: -3 };
const BARROW_DOOR_STEP_OUT = 2;
const BARROW_DOOR_LEAVE = 3;
const CAVE_MOUTH_APPROACH = 4;
const TROLL_WAKE_STANDOFF = 3.4;

export const HILL_BEACONS = ["heath", "meadow", "gloamridge", "westridge"];

export const atPellTower = () => at(PELL_TOWER_DOOR.x, PELL_TOWER_DOOR.z);
const atGooseDoor = () => at(GOOSE_DOOR.x, GOOSE_DOOR.z);
const atCaveMouth = () => at(MOUTH.x, MOUTH.z + CAVE_MOUTH_APPROACH);

// The cradle's candles when you stand in the tower; its undercroft fire once you are below.
export function locateEmptyCradle(): StoryPoint | null {
  if (UG.zone === "vault") return atF("vault")();
  if (CUT.b !== V.tower) return atPellTower();
  const [x, z] = V.tower.local(
    UNDERCROFT_CANDLES_LOCAL[0],
    UNDERCROFT_CANDLES_LOCAL[1],
  );
  return at(x, z);
}

export function locateForge(): StoryPoint | null {
  return fireLit("forge") && !G.spells.flare ? atF("forge")() : atC("hilda")();
}

export function locateKindlingStones(): StoryPoint {
  return at(REG.circle.x, REG.circle.z);
}

export function locateBarrowTomb(): StoryPoint {
  if (UG.zone === "crypt" && UGP.adaTomb)
    return at(UGP.adaTomb.x, UGP.adaTomb.z, true);
  return at(SITES.barrowDoor.x + BARROW_DOOR_STEP_OUT, SITES.barrowDoor.z);
}

export function locateBarrowExit(): StoryPoint {
  return at(SITES.barrowDoor.x + BARROW_DOOR_LEAVE, SITES.barrowDoor.z);
}

export function locateNearestWisp(): StoryPoint | null {
  const wisp = nearestWispFire();
  return wisp ? at(wisp.x, wisp.z) : null;
}

// Far from the Hollow, point at the first unlit lamp on the path; close, point at the Hollow itself.
export function locateGloamwoodPath(): StoryPoint {
  const unlit = LAMPS.find((lamp) => !lamp.lit);
  const hollowDistance = Math.hypot(
    player.x - SITES.hollow.x,
    player.z - SITES.hollow.z,
  );
  if (unlit && hollowDistance > GLOAMWOOD_NEAR_RANGE)
    return at(unlit.x, unlit.z);
  return at(SITES.hollow.x, SITES.hollow.z);
}

export function locateHollowBrazier(): StoryPoint {
  const cold = SITES.hollow.braziers.find((brazier) => !brazier.lit);
  return cold ? at(cold.x, cold.z) : at(SITES.hollow.x, SITES.hollow.z);
}

export function locateLongFieldBonfire(): StoryPoint {
  const { sheaf, bonfire } = SITES;
  if (near(sheaf.x, sheaf.z, LONG_FIELD_NEAR_RANGE)) {
    return at(
      bonfire.x + BONFIRE_WAITING_SPOT.dx,
      bonfire.z + BONFIRE_WAITING_SPOT.dz,
    );
  }
  return at(
    sheaf.x + LONG_FIELD_ROAD_SPOT.dx,
    sheaf.z + LONG_FIELD_ROAD_SPOT.dz,
  );
}

export function locateLongField(): StoryPoint {
  return at(SITES.sheaf.x, SITES.sheaf.z);
}

export function locateStash(): StoryPoint | null {
  return SITES.stash ? at(SITES.stash.x, SITES.stash.z) : null;
}

export function litBeaconCount(): number {
  return HILL_BEACONS.filter((name) => fireLit("bc_" + name)).length;
}

// The unlit beacon nearest the player (the first one wins a tie).
export function locateNearestDarkBeacon(): StoryPoint | null {
  let nearest: StoryFire | null = null;
  let nearestDistance = 1e9;
  for (const name of HILL_BEACONS) {
    const beacon: StoryFire = fireById("bc_" + name)!;
    if (beacon.lit) continue;
    const distance = Math.hypot(beacon.x - player.x, beacon.z - player.z);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = beacon;
    }
  }
  return nearest ? at(nearest.x, nearest.z) : null;
}

export const locateToadIsle = () => at(SITES.toadIsle.x, SITES.toadIsle.z);
export const locateCatIsle = () => at(SITES.catIsle.x, SITES.catIsle.z);

// Below ground the troll's fire marks the spot; above it, the cave mouth.
export function locateTrollFire(): StoryPoint | null {
  return UG.zone === "cave" ? atF("troll_fire")() : atCaveMouth();
}

export function locateTrollToWake(): StoryPoint {
  if (UG.zone === "cave" && UGP.troll)
    return at(UGP.troll.x, UGP.troll.z + TROLL_WAKE_STANDOFF, true);
  return atCaveMouth();
}

// Under the ground the collapse and the sack are marked; on the surface, the Goose's door.
export function locateTunnelCollapse(): StoryPoint {
  return UG.zone ? at(UGP.collapse[0], UGP.collapse[1], true) : atGooseDoor();
}

export function locateNettleSack(): StoryPoint {
  return UG.zone ? at(UGP.nettleSack.x, UGP.nettleSack.z, true) : atGooseDoor();
}

export function locateNettle(): StoryPoint | null {
  return UG.zone ? atC("nettle")() : atGooseDoor();
}
