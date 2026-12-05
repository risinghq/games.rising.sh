import * as THREE from "three";
import type { Faction } from "../../../sim/types";
import { SIDE_CSS } from "../../../core/side-style";

/** An Uplink's pip on the minimap, in its holder's colour. */
export const MINIMAP_OWNER: Record<Faction, string> = {
  blue: "#4fa3ff",
  red: "#ff5a4a",
  green: "#4fd86a",
  purple: "#b070ff",
};
export const OWNER_COLOUR: Record<Faction, number> = {
  blue: 0x4fa3ff,
  red: 0xff5a4a,
  green: 0x4fd86a,
  purple: 0xb070ff,
};
export const TEAM_CSS: Record<Faction, string> = SIDE_CSS;
export const NEUTRAL = 0xe8c66a;
export const GOLD = 0xffd66e;
/** The dark track under the capture bar and a crate's burn-out ring. */
export const RING_DARK = 0x0b0f16;
/** Sim ticks of visible parachute descent before a crate lands. */
export const FALL = 26;
/** How high a crate starts its descent (world units). */
export const FALL_H = 7;

export const discGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
