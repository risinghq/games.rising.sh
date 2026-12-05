/**
 * The shared voice of the callouts: per-line cooldowns, the count of what was
 * said, and the banner budget. Every detector speaks through it, so the rules
 * for "not too often" live in one place.
 *
 * Times are sim seconds for detection windows and cooldowns (so a faster
 * game speed needs no change) and render seconds for the delivery queue.
 */
import type { Faction, PowerKind, World } from "../../sim/types";
import type { Announcement, AnnounceTone } from "../announce";
import { SIDE_NAME } from "../side-style";
import type { RadioLine } from "./radio";

export const CALLOUTS = {
  /** Per-line cooldowns, sim seconds. */
  cooldownS: {
    "hq-attack": 30,
    /** The HQ is being hit where the player can already see it: say it less often. */
    "hq-attack-seen": 60,
    "base-attack": 30,
    "units-attack": 60,
    "squad-lost": 20,
    "harvester-lost": 20,
    "unit-lost": 15,
    "structure-lost": 15,
    "structure-killed": 15,
    promoted: 25,
    "no-scrap": 8,
    "cant-build": 8,
    "enemy-barrage": 20,
    "enemy-emp": 20,
    "enemy-droppod": 20,
    /** Our Condor put its squads down / one of ours went down (bail-out or lost with them) / the enemy lands troops. */
    "troops-deployed": 20,
    "condor-down": 10,
    "enemy-drop": 20,
    // Goliaths (GOLIATH.md): a Gantry's build is public news, and so is everything a Goliath does
    "enemy-goliath-build": 20,
    "enemy-goliath-soon": 20,
    "enemy-goliath": 10,
    "goliath-ready": 10,
    "goliath-attack": 30,
    /** Our Goliath hit where the player can already see it (only said for a base or the last life). */
    "goliath-attack-seen": 60,
    "enemy-goliath-dig": 20,
    "enemy-goliath-pack": 30,
    "goliath-anchored": 15,
    /** Each weapon system's own line, per side and direction ("enemy-goliath-mortars", "goliath-laser-down"…). */
    "goliath-weapon": 20,
    "goliath-airborne": 20,
    "enemy-goliath-airborne": 20,
    "goliath-dropped": 10,
    "enemy-goliath-dropped": 10,
  } as Record<string, number>,
  /**
   * An enemy calldown aimed at our units or buildings (the siren's
   * "threatened" rule). The Sky Hammer has its own spoken banner. Each line
   * is only worth saying while the reticle is still up.
   */
  calldownLines: {
    barrage: { key: "enemy-barrage", text: "Incoming artillery!", staleS: 1.5 },
    emp: { key: "enemy-emp", text: "EMP inbound!", staleS: 1 },
    droppod: { key: "enemy-droppod", text: "Enemy drop pod!", staleS: 2.5 },
  } as Partial<
    Record<PowerKind, { key: string; text: string; staleS: number }>
  >,
  /** A streak mostly made by one calldown is its own banner ("Sky Hammer: triple kill"), with this cooldown. */
  calldownStreakCooldownS: 10,
  /** "Squad lost": this many own unit deaths within the window. */
  squadDeaths: 3,
  squadWindowS: 3,
  /** Enemy combat aircraft out of sight this long re-arm "Enemy aircraft detected". */
  airRearmS: 120,
  /** Scan for newly visible aircraft every this many seconds. */
  airScanS: 0.5,
  /** Kill streaks: kills inside this sliding window… */
  streakWindowS: 4,
  /** …announced after this settle time, so a fast third kill upgrades the line. */
  streakHoldS: 0.6,
  /** Streak tiers (kills in the window) and each tier's own cooldown. */
  tiers: [
    {
      n: 5,
      key: "streak-5",
      text: "Rampage",
      tone: "epic",
      priority: 2,
      cooldownS: 45,
    },
    {
      n: 3,
      key: "streak-3",
      text: "Triple kill",
      tone: "good",
      priority: 2,
      cooldownS: 30,
    },
    {
      n: 2,
      key: "streak-2",
      text: "Double kill",
      tone: "good",
      priority: 3,
      cooldownS: 30,
    },
  ] as {
    n: number;
    key: string;
    text: string;
    tone: AnnounceTone;
    priority: number;
    cooldownS: number;
  }[],
  /** Kills of units worth at least this much scrap get their own banner. */
  bigKillValue: 350,
  bigKillCooldownS: 15,
  /** At least this long between any two kill banners (sparing)… */
  killBannerGapS: 6,
  /** …except a streak climbing to a higher tier, which only needs this. */
  escalateGapS: 2,
  /**
   * At most this many banners in any 60 s: past it, flavour kill banners
   * (streaks, big kills: priority 2 and 3) are dropped, while news (an HQ
   * falling, a Goliath on the field) always shows. A Goliath racking up
   * kills fed streak banners faster than the pleasantness budget allows.
   */
  bannersPerMinute: 6,
  /** Losing a unit worth this much (or a rank-2 veteran) gets a radio line. */
  bigLossValue: 350,
} as const;

export interface CalloutHooks {
  world: World;
  player: Faction;
  spectator: boolean;
  /** Is the tile point inside the camera view? */
  onScreen(x: number, y: number): boolean;
  /** Hand a line to the radio announcer. */
  radio(line: RadioLine): void;
  /** Raise a banner (the HUD shows it; the announcer reads it out). */
  announce(a: Announcement): void;
}

export const SIDE: Readonly<Record<Faction, string>> = SIDE_NAME;

export class CalloutVoice {
  private last = new Map<string, number>();
  /** When each banner went up (CALLOUTS.bannersPerMinute). */
  private shown: number[] = [];
  /** When the last kill banner went up (kill banners keep a gap between them). */
  lastKillBanner = -Infinity;
  /** Lines and banners raised, by key (debug/measurement). */
  readonly counts = new Map<string, number>();

  constructor(readonly h: CalloutHooks) {}

  /** Is the cooldown for `key` over? (Doesn't start it.) */
  ready(key: string, t: number, cd = CALLOUTS.cooldownS[key] ?? 0): boolean {
    return t - (this.last.get(key) ?? -Infinity) >= cd;
  }

  /** Start the cooldown for `key` without saying anything (a line that covers for it). */
  start(key: string, t: number): void {
    this.last.set(key, t);
  }

  say(line: RadioLine, t: number, cdKey = line.key): void {
    this.last.set(cdKey, t);
    this.count(line.key);
    this.h.radio(line);
  }

  /** A kill banner: past the minute's budget the flavour is dropped, and it holds back the next kill banner. */
  banner(a: Announcement, t: number): void {
    // (a busy minute keeps its headlines and drops the flavour)
    if (
      (a.priority ?? 2) >= 2 &&
      this.bannersWithin(t) >= CALLOUTS.bannersPerMinute
    )
      return;
    this.lastKillBanner = t;
    this.show(a, t);
  }

  /** A banner that is news, not a kill: it starts its cooldown but doesn't hold back the next kill banner. */
  raise(a: Announcement, t: number, cdKey = a.key): void {
    this.last.set(cdKey, t);
    this.show(a, t);
  }

  private show(a: Announcement, t: number): void {
    this.count(a.key);
    this.shown.push(t);
    this.h.announce(a);
  }

  private count(key: string): void {
    this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
  }

  /** Banners shown in the 60 s up to `t` (older ones are forgotten). */
  private bannersWithin(t: number): number {
    while (this.shown.length > 0 && t - this.shown[0]! >= 60)
      this.shown.shift();
    return this.shown.length;
  }
}
