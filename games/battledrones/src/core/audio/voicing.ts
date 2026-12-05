import type { SfxName } from "./names";

export const DUCKS: Partial<Record<SfxName, [number, number]>> = {
  bigExplosion: [6, 0.6],
  alert: [5, 0.6],
  inbound: [5, 0.7],
  victory: [6, 1.2],
  defeat: [6, 1.2],
  topple: [6, 0.9],
  love: [5, 1.2]
};

export const GAP: Partial<Record<SfxName, number>> = {
  mg: 0.07, flak: 0.06, cannon: 0.05, laser: 0.06, explosion: 0.06, heal: 0.4, alert: 3, click: 0.02,
  kill: 0.08, lost: 0.08, coin: 0.1, inbound: 2,
  deny: 0.25, squad: 0.1,
  siren: 1.6, emp: 0.25, pod: 0.3, hammer: 0.6, charge: 1, uplink: 0.2,
  capture: 0.8, uplinkLost: 0.8, drop: 2, crate: 0.3,
  rifle: 0.06, snipe: 0.12, crush: 0.15, clank: 0.07, thrust: 0.3,
  anchor: 0.8, packup: 1, stomp: 0.18, topple: 0.6, offline: 0.4, reboot: 0.6, weld: 1.4, rollout: 2, hook: 0.6, love: 2
};

/** Weapon and impact sounds: these thin out at faster game speeds (setTempo). */
export const BATTLE = new Set<SfxName>(["cannon", "heavy", "mg", "flak", "rocket", "missile", "laser", "shell", "bomb", "explosion", "bigExplosion", "heal", "rifle", "snipe", "crush", "clank", "stomp", "weld"]);

/** Short feedback cues that may use the reserved voices above the battle cap. */
export const PRIORITY = new Set<SfxName>(["kill", "lost", "coin", "alert", "inbound"]);
