import { GOLIATH } from "../../../sim/balance";
import type { Faction, GoliathMode } from "../../../sim/types";
import type { GroundGfx } from "../../three/ground-gfx";

/** Team colours of rings on the ground. */
export const MARK_COLOUR: Record<Faction, number> = {
  blue: 0x3d8bff,
  red: 0xff4a3a,
  green: 0x34d058,
  purple: 0xa860ff,
};

/** What the rings need to know about a Goliath as drawn. */
export interface MarkState {
  x: number;
  y: number;
  faction: Faction;
  /** Anchoring as shown (0–1 each) and the build ring's flare. */
  lower: number;
  spikes: number;
  ringFlash: number;
  /** Threat ring radius as drawn. */
  reach: number;
  /** The sim's mode, and how far into a change of it (0–1). */
  mode: GoliathMode;
  modeK: number;
  /** The view's clock (ms), which turns the threat ring. */
  time: number;
  /** Ground height under its feet. */
  surface: number;
}

/**
 * A Goliath's rings on the ground (drawn through the fog: it is always seen):
 * the threat ring at its reach (strong when selected, faint for an enemy's),
 * the build ring in team colour while dug in, and a progress arc round its
 * feet while it anchors or packs up.
 */
export function drawMarks(
  g: GroundGfx,
  s: MarkState,
  selected: boolean,
  ours: boolean,
): void {
  const { x, y } = s;
  const team = MARK_COLOUR[s.faction];
  // the build ring: where outposts may go up
  const dug = s.lower * s.spikes;
  if (dug > 0.02) {
    const R = GOLIATH.buildRing;
    const flare = s.ringFlash;
    g.fillStyle(team, (ours ? 0.05 : 0.03) * dug + 0.08 * flare).fillCircle(
      x,
      y,
      R,
    );
    g.lineStyle(
      1.6 + 2 * flare,
      team,
      ((ours ? 0.5 : 0.28) + 0.4 * flare) * dug,
      0.4,
    ).strokeCircle(x, y, R);
  }
  // the threat ring: dashes at its reach, shrinking as weapons go
  if (s.reach > 0.1 && (selected || !ours)) {
    const a = selected ? 0.7 : 0.22;
    const n = 48;
    const turn = s.time * 0.00012;
    g.lineStyle(
      selected ? 1.6 : 1.2,
      ours ? 0xffffff : 0xff7a6a,
      a,
      selected ? 0.4 : 0,
    );
    for (let i = 0; i < n; i += 2) {
      const a0 = (i / n) * Math.PI * 2 + turn;
      g.arc(x, y, s.reach, a0, a0 + (Math.PI * 2) / n);
    }
  }
  // digging in or packing up: a progress arc round its feet
  if (s.mode === "anchoring" || s.mode === "packing") {
    const r = 1.45;
    const h = s.surface + 0.05;
    const a0 = -Math.PI / 2;
    const a1 = a0 + Math.PI * 2 * s.modeK;
    g.lineStyle(7, 0x0c1016, 0.6, 0).strokeCircle(x, y, r, h);
    g.lineStyle(4.5, s.mode === "packing" ? 0xffb347 : team, 0.95, 0).arc(
      x,
      y,
      r,
      a0,
      a1,
      h + 0.005,
    );
    g.fillStyle(0xffffff, 0.9).fillCircle(
      x + Math.cos(a1) * r,
      y + Math.sin(a1) * r,
      g.px(x, y) * 3.5,
      h + 0.01,
    );
  }
}
