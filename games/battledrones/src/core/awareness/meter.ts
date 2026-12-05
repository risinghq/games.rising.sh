import { BUILDINGS, UNITS } from "../../sim/balance";
import type { Faction, Unit, World } from "../../sim/types";

export const METER = {
  /** Units needed on each side, in view, for the meter to show. */
  minUnits: 2,
  /** …and shots fired in view within this many sim seconds. */
  shotWindowS: 3,
  /** Smoothing time constant of the displayed share, ms. */
  lerpMs: 300,
  /** "Turning point!" when the share swings this much… */
  swing: 0.2,
  /** …within this many sim seconds… */
  swingWindowS: 4,
  /** …at most this often. */
  swingCooldownS: 8,
  /** The meter lingers this long (sim s) after the fight condition lapses. */
  lingerS: 1.5,
} as const;

export interface SideTally {
  n: number;
  /** Σ cost × hp / maxHp. */
  value: number;
}

/**
 * Who is winning the fight in view? Units (and armed defences) inside the
 * view rectangle, scored cost × remaining HP fraction. Enemies count only if
 * the player can see them (`visible`, and `seen` for the unit itself: a
 * Sniper Team hidden in the woods doesn't count) — except a kind the enemy
 * always sees (a Goliath, fog or not); harvesters and other unarmed units
 * don't count. Spectators: `player` is blue and `visible` always true.
 */
export function tallyView(
  w: World,
  player: Faction,
  inView: (x: number, y: number) => boolean,
  visible: (x: number, y: number) => boolean,
  seen: (u: Unit) => boolean = () => true,
): { own: SideTally; enemy: SideTally } {
  const own: SideTally = { n: 0, value: 0 };
  const enemy: SideTally = { n: 0, value: 0 };
  for (const u of w.units.values()) {
    const st = UNITS[u.kind];
    if (st.targets === "none" || !inView(u.x, u.y)) continue;
    const mine = u.faction === player;
    if (!mine && !st.alwaysVisible && (!visible(u.x, u.y) || !seen(u)))
      continue;
    const side = mine ? own : enemy;
    side.n++;
    side.value += (st.cost * Math.max(0, u.hp)) / st.hp;
  }
  for (const b of w.buildings.values()) {
    if (b.kind !== "turret" && b.kind !== "sam-site") continue;
    const st = BUILDINGS[b.kind];
    const s = st.size / 2;
    if (!inView(b.tx + s, b.ty + s)) continue;
    const mine = b.faction === player;
    if (!mine && !visible(b.tx + s, b.ty + s)) continue;
    (mine ? own : enemy).value += (st.cost * Math.max(0, b.hp)) / st.hp;
  }
  return { own, enemy };
}

export interface MeterView {
  /** Show the bar. */
  shown: boolean;
  /** Displayed own share 0..1 (smoothed). */
  share: number;
  /** A big swing just happened: toward the player ("up") or away ("down"). */
  turning: "up" | "down" | null;
}

/**
 * The battle meter's state: shows while ≥ 2 armed units per side are in view
 * and shots were fired there recently; the displayed share eases toward the
 * live one; a swing of more than 0.2 within 4 s flashes "Turning point!".
 */
export class BattleMeter {
  private share = 0.5;
  private shown = false;
  private lastOk = -Infinity;
  private history: { t: number; s: number }[] = [];
  private lastTurn = -Infinity;
  private shownAt = -Infinity;

  /**
   * One update. `tally` is this frame's view tally, `lastShotT` the sim time
   * of the latest shot fired in view, `t` sim seconds now, `dtMs` the real
   * frame time, `viewJumped` true when the camera moved a lot (a swing
   * caused by panning is not a turning point).
   */
  update(
    tally: { own: SideTally; enemy: SideTally },
    lastShotT: number,
    t: number,
    dtMs: number,
    viewJumped = false,
  ): MeterView {
    const M = METER;
    const fight =
      tally.own.n >= M.minUnits &&
      tally.enemy.n >= M.minUnits &&
      t - lastShotT <= M.shotWindowS;
    const live =
      tally.own.value + tally.enemy.value > 0
        ? tally.own.value / (tally.own.value + tally.enemy.value)
        : 0.5;
    if (fight) this.lastOk = t;
    const wasShown = this.shown;
    this.shown = t - this.lastOk <= M.lingerS;
    if (!this.shown) {
      this.history = [];
      return { shown: false, share: this.share, turning: null };
    }
    if (!wasShown) {
      // appear at the live share (no slide in from 50/50)
      this.share = live;
      this.shownAt = t;
      this.history = [];
    } else if (fight)
      this.share +=
        (live - this.share) * (1 - Math.exp(-Math.max(0, dtMs) / M.lerpMs));
    if (viewJumped) this.history = [];
    let turning: MeterView["turning"] = null;
    if (fight) {
      this.history.push({ t, s: live });
      while (this.history.length && t - this.history[0]!.t > M.swingWindowS)
        this.history.shift();
      const oldest = this.history[0]!;
      const d = live - oldest.s;
      if (
        Math.abs(d) > M.swing &&
        t - this.lastTurn >= M.swingCooldownS &&
        t - this.shownAt >= 1
      ) {
        this.lastTurn = t;
        turning = d > 0 ? "up" : "down";
        this.history = [{ t, s: live }];
      }
    }
    return { shown: true, share: this.share, turning };
  }
}

// ================================================================= geometry
