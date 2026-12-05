import { TICK_RATE } from "../../sim/balance";
import type { Faction, FxEvent } from "../../sim/types";
import { clamp01 } from "../ease";
import { MUSIC } from "./tuning";

export interface MoodHooks {
  player: Faction;
  spectator: boolean;
  /** 0–1 loudness of a point (tiles) for the local listener; 0 out of earshot. */
  earshot(x: number, y: number): number;
  /** May the local player see this point (fog)? */
  sees(x: number, y: number): boolean;
  /** Faction of a live unit or building, if any. */
  factionOf(id: number): Faction | null;
  /** Would a strike of radius `r` at (x, y) catch any of our units or buildings? (Default: no.) */
  threatened?(x: number, y: number, r: number): boolean;
  /**
   * Is this unit of ours part of the base (awareness.ts baseGoliath: an
   * anchored Goliath, or any Goliath once the HQ is gone)? Hits on it raise
   * the base alarm like hits on a building. (Default: no.)
   */
  baseUnit?(id: number): boolean;
}

/**
 * Battle intensity for the score, from the sim's fx stream:
 *   I = clamp(audibleShots4s / 32 + 0.5·(base under sustained attack)
 *             + 0.25·min(1, ownLosses10s / 3) + strike, 0, 1),
 * where `strike` is the loudest calldown still ringing (an impact in
 * earshot, fading over 6 s: Barrage 0.45, Sky Hammer 0.85 — in full when it
 * lands on our things, at least half anywhere; an enemy reticle over our
 * things holds 0.35 until it lands). Floored at 0.3 while our units have
 * fought anywhere in the last 8 s (and from a Last Stand wave's warning
 * until it arrives), and smoothed with a quick attack and a slow release.
 * Spectators hear all on-screen combat (and on-screen deaths of either
 * side), with no alarm.
 */
export class BattleMood {
  /** Smoothed intensity, 0–1. */
  level = 0;
  private shots: { t: number; w: number }[] = [];
  private shotSum = 0;
  private deaths: number[] = [];
  private buildingHits: number[] = [];
  private buildingHitAt = -Infinity;
  private attackStart = -Infinity;
  private contactAt = -Infinity;
  /** Calldown boosts: start time, size, length (s); fading out, or held flat (a telegraph). */
  private strikes: { t: number; w: number; s: number; flat: boolean }[] = [];
  private waveUntil = -Infinity;
  private now = 0;

  constructor(private h: MoodHooks) {}

  /** Feed one sim tick's fx events at sim time `t` (seconds). */
  events(fx: readonly FxEvent[], t: number): void {
    this.now = t;
    const h = this.h;
    for (const e of fx) {
      switch (e.type) {
        case "shot": {
          const w =
            h.sees(e.x, e.y) || h.sees(e.tx, e.ty) ? h.earshot(e.x, e.y) : 0;
          if (w > 0.05) {
            this.shots.push({ t, w });
            this.shotSum += w;
          }
          if (!h.spectator && h.factionOf(e.sourceId) === h.player)
            this.contactAt = t;
          break;
        }
        case "hit":
          if (
            h.spectator
              ? e.building && h.sees(e.x, e.y) && h.earshot(e.x, e.y) > 0.3
              : e.faction === h.player
          ) {
            if (!h.spectator) this.contactAt = t;
            // (a Goliath that is our base, or our last life, sounds the alarm like a building)
            if (e.building || (!h.spectator && h.baseUnit?.(e.id)))
              this.buildingHit(t);
          }
          break;
        case "death":
          if (
            h.spectator
              ? h.sees(e.x, e.y) && h.earshot(e.x, e.y) > 0.3
              : e.faction === h.player
          )
            this.deaths.push(t);
          break;
        case "calldown":
          // the reticle is up over our things: hold your breath (a Sky Hammer's charge is 3 s)
          if (
            !h.spectator &&
            e.faction !== h.player &&
            h.threatened?.(e.x, e.y, e.radius)
          )
            this.strike(
              t,
              MUSIC.telegraphBoost,
              Math.max(0.5, e.landTick / TICK_RATE - t),
              true,
            );
          break;
        case "calldownImpact": {
          // calldowns are public: no fog check, just how close it is (and whether it hit home)
          let k = h.earshot(e.x, e.y);
          if (e.power === "hammer") {
            k = Math.max(k, MUSIC.strikeHammerFloor);
            if (!h.spectator && h.threatened?.(e.x, e.y, e.radius)) k = 1;
          }
          if (k > 0.05)
            this.strike(t, MUSIC.strikeBoost[e.power] * k, MUSIC.strikeFadeS);
          break;
        }
        case "waveIncoming":
          this.waveUntil = Math.max(
            this.waveUntil,
            t + e.eta / TICK_RATE + MUSIC.waveHoldS,
          );
          break;
      }
    }
  }

  private strike(t: number, w: number, s: number, flat = false): void {
    this.strikes.push({ t, w, s, flat });
    if (this.strikes.length > 12) this.strikes.shift();
  }

  /** The biggest calldown boost still ringing at `t` (they don't stack: three shells are one Barrage). */
  private strikeLevel(t: number): number {
    let best = 0;
    this.strikes = this.strikes.filter((b) => t - b.t <= b.s);
    for (const b of this.strikes)
      if (t >= b.t)
        best = Math.max(best, b.flat ? b.w : b.w * (1 - (t - b.t) / b.s));
    return best;
  }

  private buildingHit(t: number): void {
    const hits = this.buildingHits;
    hits.push(t);
    while (hits.length && t - hits[0]! > MUSIC.alarmWindowS) hits.shift();
    // a sustained attack (or one already running) keeps the alarm up
    const running = t - this.buildingHitAt <= MUSIC.buildingHitS;
    if (hits.length >= MUSIC.alarmHits || running) {
      if (!running) this.attackStart = t;
      this.buildingHitAt = t;
    }
  }

  /** Unsmoothed intensity at sim time `t`. */
  raw(t: number = this.now): number {
    const m = MUSIC;
    while (this.shots.length && t - this.shots[0]!.t > m.shotWindowS)
      this.shotSum -= this.shots.shift()!.w;
    while (this.deaths.length && t - this.deaths[0]! > m.deathWindowS)
      this.deaths.shift();
    if (!this.shots.length) this.shotSum = 0;
    const building =
      t - this.buildingHitAt <= m.buildingHitS
        ? this.h.spectator
          ? 0.3
          : m.buildingHitBoost
        : 0;
    const deaths =
      m.deathBoost * Math.min(1, this.deaths.length / m.deathsForFull);
    const full = m.shotsForFull * (this.h.spectator ? m.spectatorShotScale : 1);
    const fight = this.shotSum / full + building + deaths + this.strikeLevel(t);
    const contact =
      !this.h.spectator && t - this.contactAt <= m.contactS
        ? m.contactFloor
        : 0;
    const wave = t <= this.waveUntil ? m.waveFloor : 0;
    return clamp01(Math.max(fight, contact, wave));
  }

  /**
   * Our base is under sustained attack: the alarm motif, for at most the
   * first alarmMaxS of each attack. Never for spectators.
   */
  alarm(t: number = this.now): boolean {
    return (
      !this.h.spectator &&
      t - this.buildingHitAt <= MUSIC.buildingHitS &&
      t - this.attackStart <= MUSIC.alarmMaxS
    );
  }

  /** Advance the smoothing by `dt` real seconds; returns the new level. */
  update(dt: number, t: number = this.now): number {
    const target = this.raw(t);
    const tc = target > this.level ? MUSIC.attackS : MUSIC.releaseS;
    this.level += (target - this.level) * (1 - Math.exp(-Math.max(0, dt) / tc));
    return this.level;
  }
}
