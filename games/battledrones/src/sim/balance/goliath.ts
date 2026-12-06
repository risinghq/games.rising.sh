import type { ArmedStats } from "./armed";

/** One Goliath weapon system: a weapon, and the share of max HP below which damage takes it offline. */
export interface GoliathWeaponStats extends ArmedStats {
  name: string;
  /** Offline below this share of max HP (0: never — the machine guns). */
  lostBelow: number;
}

/**
 * The Goliath (GOLIATH.md; goliath.ts, lift.ts) and its Gantry. Every number
 * here is a starting point for tuning with tools/balance.ts, not a promise.
 */
export const GOLIATH = {
  /** Each Goliath costs this much more (share of list price) for every one the side already has (alive, or on the Gantry). */
  costStep: 0.25,
  /** Goliaths a Gantry queues at once (one on the cradle). */
  queueMax: 1,
  /** Build share past which the enemy hears "Enemy Goliath nearly complete". */
  nearlyDone: 0.85,
  /** Seconds to dig in (anchor), and to pack up again: leaving under fire is the risky moment. */
  anchorTime: 4,
  packTime: 6,
  /** Footprint edge (tiles) of the ground it needs to anchor on: buildable, nothing in the way. Harvesters dock at its edge. */
  footprint: 2,
  /** Anchored: buildings may go up this far (tiles) from its centre to their footprint, as outposts. */
  buildRing: 3,
  /** Seconds a repaired weapon takes to reboot… */
  reboot: 2.5,
  /** …once HP is back this share of max above the line where it went offline (no flicker at the line). */
  restoreMargin: 0.05,
  /**
   * Weapon strength ≈ 2 Mortars, 1 Lancer, 1 Mastodon and 1 Trooper Squad
   * (≈ 1,400 scrap of firepower), lost in this order as its health falls.
   */
  weapons: {
    // two shoulder tubes taking turns: a Mortar shell every 1.5 s. (A tighter
    // burst than the Mortar's 1.1: at 1.1 a cost-equal group of Rocket Squads
    // only edged it, −0.14 in tools/balance.ts goliath duels; at 0.9, −0.39,
    // a real answer like Lancers, Wasps and Hornets, and it still beats Troopers.)
    mortars: {
      name: "Mortars",
      lostBelow: 0.75,
      targets: "ground",
      dps: 36,
      range: 8,
      minRange: 2.5,
      shotInterval: 1.5,
      splash: 0.9,
      projectileSpeed: 5.5,
      dmgType: "explosive",
      fx: "shell",
    },
    laser: {
      name: "Eye laser",
      lostBelow: 0.5,
      targets: "both",
      dps: 28,
      range: 4.5,
      shotInterval: 0.8,
      dmgType: "laser",
      fx: "laser",
      airMult: 0.65,
    },
    // two arm cannons taking turns: a Mastodon's damage, half a shell at a time
    cannons: {
      name: "Arm cannons",
      lostBelow: 0.25,
      targets: "ground",
      dps: 46,
      range: 4,
      shotInterval: 0.6,
      dmgType: "cannon",
      fx: "heavy-cannon",
    },
    mg: {
      name: "Machine guns",
      lostBelow: 0,
      targets: "both",
      dps: 15,
      range: 3,
      shotInterval: 0.4,
      dmgType: "kinetic",
      fx: "mg",
      airMult: 0.5,
    },
  } as Record<"mortars" | "laser" | "cannons" | "mg", GoliathWeaponStats>,
  /** Two-Condor lift (lift.ts). */
  lift: {
    /** Lift speed as a share of the Condor's. */
    speedMult: 0.5,
    /** Dropped over land (a Condor shot down): this share of max HP in damage. Over water, sea, lava or rock: destroyed. */
    dropDamage: 0.25,
    /** Each Condor hooks on this far (tiles) to either side of the Goliath's centre. */
    span: 1.1,
    /** A Condor within this distance (tiles) of its hook point has hooked on. */
    hookRange: 0.3,
    /** A set-down point that isn't ground a Goliath can stand on snaps to the nearest that is, this far (tiles) at most. */
    setDownSearch: 6,
  },
  /** A destroyed Goliath scatters this share of its list price over `piles` scrap piles across ~2×`spread` tiles. */
  salvage: { share: 0.3, piles: [6, 8] as [number, number], spread: 2.5 },
  /** A Gantry destroyed mid-build scatters this share of the scrap paid × the build's progress, in up to `piles` piles. */
  gantrySalvage: { share: 0.3, piles: 4, spread: 2.5 },
  /** Seconds a scrap pile lies before it burns out (longer than a wreck: holding the ground pays). */
  pileTtl: 90,
  /** Robot Love mutator: enemy Goliaths this close (tiles, centre to centre) fall in love, and the match is a draw. */
  love: { range: 5 },
  /** Goliath Armada mutator: the four starting Goliaths hang this far (tiles) either way of the HQ's centre, on each axis (lift.ts armadaStart). */
  armada: { gap: 2.2 },
};
