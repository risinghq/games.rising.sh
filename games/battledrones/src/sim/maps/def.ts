import type { Biome, UnitKind } from "../types";
import type { UplinkDef } from "../objectives";
import type { MutatorId } from "../rules";
import type { Painter } from "./painter";

export type Pt = [number, number];

/**
 * Skirmish maps, in map-picker order (the classic Proving Grounds first, to
 * learn on). A 2-player map is point-symmetric (rotated 180° about the
 * centre), so both sides get identical terrain; a four-player map (`players:
 * 4`) is symmetric under a quarter turn, one side in each corner (sides.ts),
 * so all four do. Maps are painted
 * procedurally from a fixed seed with simple shape primitives — the same
 * definition feeds the simulation and (via tools/export-maps.ts) the
 * offline terrain renderer that paints the matching ground art.
 */

export interface MapDef {
  id: string;
  name: string;
  biome: Biome;
  size: number;
  /** One-line flavour for the map picker. */
  blurb: string;
  /** Blue HQ top-left tile; red is mirrored (on a four-player map every side's is blue's, turned). */
  hq: [number, number];
  /** Four sides, one per corner, the map symmetric under a quarter turn (default 2: blue and red). */
  players?: 2 | 4;
  seed: number;
  paint(p: Painter): void;
  /**
   * Capturable Uplink relays (objectives.ts), in tiles: each point and its
   * mirror image get one (a point at the exact centre is its own mirror).
   * An entry can carry its own rules: an island relay only infantry can take.
   */
  uplinks: UplinkDef[];
  /** Supply-drop sites (blue-side, tiles); every drop lands a crate at one and at its mirror. */
  dropSites: Pt[];
  /**
   * Units both sides start with on top of the classic harvester and Trooper
   * Squad (skirmish only). They join the rules' startUnits, so the AI plans
   * around them and Airborne doesn't hand out a second Condor; a Condor the
   * map gives is free (Unit.free).
   */
  startUnits?: UnitKind[];
  /** The starting Trooper Squad begins aboard the starting Condor. */
  squadAboard?: boolean;
  /** Islands only a Condor reaches: no buildings or Drop Pods off a side's home land (Rules.islands). */
  islands?: boolean;
  /** A side with no Condor gets a free one, with a squad if it's short (lifeline.ts). */
  lifeline?: boolean;
  /** HQ trickle on this map, scrap/s (default ECONOMY.hqTrickle). */
  hqTrickle?: number;
  /** Mutators that would break this map: left out of its matches, greyed out on the menu. */
  bannedMutators?: MutatorId[];
  /** Why they're banned, for the menu ("island Uplinks need Condors and infantry"). */
  banReason?: string;
  /** Offered for Last Stand? (default yes) */
  lastStand?: boolean;
  /** Career ★★ "win within" time on this map, in seconds (default STAR_SECS). */
  starSecs?: number;
  /** A generated map (mapgen.ts): its seed, layout and finished terrain grid. */
  random?: RandomMapInfo;
}

/** What mapgen.ts records about a generated map. */
export interface RandomMapInfo {
  /** The 32-bit seed it was grown from, and that seed as the short code players share. */
  seed: number;
  code: string;
  /** The layout archetype it rolled (mapgen.ts LAYOUTS), e.g. "crossing". */
  layout: string;
  /** The finished terrain (row-major size×size Terrain codes, HQ ground cleared), for runtime painting. */
  terrain: Uint8Array;
}

/** Why a mutator can't be played on this map (null: it can). */
export function mapBansMutator(def: MapDef, id: MutatorId): string | null {
  return def.bannedMutators?.includes(id)
    ? `Not on ${def.name}: ${def.banReason ?? "island Uplinks need Condors and infantry"}`
    : null;
}
