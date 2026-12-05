/**
 * Kill banners: first blood, kill streaks and big kills. A streak is the
 * kills of one side inside a sliding window, announced after a short hold so
 * a fast third kill upgrades the line. A Goliath's death is handed to
 * GoliathCallouts: always its own banner, never folded under a streak.
 */
import { UNITS } from "../../sim/balance";
import type { Faction, FxEvent, PowerKind, UnitKind } from "../../sim/types";
import { perSide, sidesOf } from "../../sim/sides";
import { powerName, powerPhrase } from "../calldown-credit";
import type { GoliathCallouts } from "./goliath-callouts";
import type { CalloutVoice } from "./voice";
import { CALLOUTS, SIDE } from "./voice";

/** Shorter names where a banner must fit a phone ("ELITE FLAK DOWN"). */
const SHORT: Partial<Record<UnitKind, string>> = { "flak-crawler": "Flak" };

interface Streak {
  /** Sim times of kills inside the window… */
  kills: number[];
  /** …and the calldown behind each one (null: a unit or building got it). */
  powers: (PowerKind | null)[];
  /** Highest tier already called in this streak. */
  tier: number;
  /** Tier waiting for its hold to expire (0 = none) and when it was reached. */
  pending: number;
  pendingAt: number;
  /** A big kill to mention under the streak banner. */
  big: string | null;
  x: number;
  y: number;
}

export class KillCallouts {
  private streaks: Record<Faction, Streak> = perSide(() => ({
    kills: [],
    powers: [],
    tier: 0,
    pending: 0,
    pendingAt: 0,
    big: null,
    x: 0,
    y: 0,
  }));
  private firstBlood = false;
  private lastBigKill = -Infinity;

  constructor(
    private v: CalloutVoice,
    private goliath: GoliathCallouts,
  ) {}

  /** A building of ours flattened by a strike rides under the strike's streak banner when one is about to be called. */
  foldIntoStreak(killer: Faction, what: string): boolean {
    const s = this.streaks[killer];
    if (!s.pending) return false;
    s.big ??= what;
    return true;
  }

  /** A kill credited to `killer` (`power`: by its calldown): first blood, streaks, big game. */
  kill(
    ev: Extract<FxEvent, { type: "death" }>,
    killer: Faction,
    t: number,
    power: PowerKind | null,
  ): void {
    const h = this.v.h;
    const name = UNITS[ev.unitKind!].name;
    const s = this.streaks[killer];
    if (!this.firstBlood) {
      this.firstBlood = true;
      const sub = h.spectator
        ? `${SIDE[killer]}${power ? `'s ${powerName(power)}` : ""} strikes first`
        : power
          ? `Enemy ${SHORT[ev.unitKind!] ?? name} destroyed by ${powerPhrase(power)}`
          : `Enemy ${name} destroyed`;
      this.v.banner(
        {
          key: "first-blood",
          text: "First blood",
          tone: "epic",
          priority: 2,
          x: ev.x,
          y: ev.y,
          sub,
          ...(h.spectator ? { say: `First blood to ${SIDE[killer]}` } : {}),
        },
        t,
      );
    }
    // streak bookkeeping (a gap longer than the window starts a new streak)
    while (s.kills.length && t - s.kills[0]! > CALLOUTS.streakWindowS) {
      s.kills.shift();
      s.powers.shift();
    }
    if (s.kills.length === 0) s.tier = 0;
    s.kills.push(t);
    s.powers.push(power);
    s.x = ev.x;
    s.y = ev.y;
    const tier = CALLOUTS.tiers.find((x) => s.kills.length >= x.n)?.n ?? 0;
    if (tier > s.tier && tier > s.pending) {
      if (!s.pending) s.pendingAt = t;
      s.pending = tier;
    }
    if (ev.unitKind === "goliath") {
      if (!this.v.h.world.winner) this.lastBigKill = t;
      this.goliath.kill(ev, killer, t, power);
      return;
    }
    const big = ev.value >= CALLOUTS.bigKillValue || ev.rank >= 3;
    if (big) {
      const label = `${ev.rank >= 3 ? "Elite " : ""}${SHORT[ev.unitKind!] ?? name}`;
      if (s.pending) s.big = `${label} destroyed`; // rides along under the streak banner
      else if (
        t - this.lastBigKill >= CALLOUTS.bigKillCooldownS &&
        t - this.v.lastKillBanner >= CALLOUTS.killBannerGapS
      ) {
        this.lastBigKill = t;
        // short on the banner ("MASTODON DOWN" fits a phone), complete on the radio
        const how = power ? ` by ${powerPhrase(power)}` : "";
        this.v.banner(
          h.spectator
            ? {
                key: `kill-${ev.unitKind}`,
                text: `${SIDE[ev.faction]} ${label} down`,
                sub: `${SIDE[killer]} scores${power ? ` · ${powerName(power)}` : ""}`,
                tone: "good",
                priority: 3,
                x: ev.x,
                y: ev.y,
              }
            : {
                key: `kill-${ev.unitKind}`,
                text: `${label} down`,
                say: `Enemy ${label} destroyed${how}`,
                tone: "good",
                priority: 3,
                x: ev.x,
                y: ev.y,
                ...(power ? { sub: powerName(power) } : {}),
              },
          t,
        );
      }
    }
  }

  /** Streak banners whose hold has run out. */
  flush(t: number): void {
    for (const f of sidesOf(this.v.h.world)) this.flushStreak(f, t);
  }

  private flushStreak(f: Faction, t: number): void {
    const s = this.streaks[f];
    if (!s.pending || t - s.pendingAt < CALLOUTS.streakHoldS) return;
    const tier = CALLOUTS.tiers.find((x) => x.n === s.pending)!;
    const escalation = s.tier > 0;
    s.tier = s.pending;
    s.pending = 0;
    const big = s.big;
    s.big = null;
    // mostly one calldown's work? Then it's that strike's banner, on its own (short) cooldown:
    // calldowns are rare, and a Sky Hammer triple kill shouldn't wait out a Stinger's
    const power = streakPower(s.powers);
    const cdKey = power
      ? `streak-calldown-${f}`
      : this.v.h.spectator
        ? tier.key
        : `${tier.key}-${f}`;
    const cooldown = power ? CALLOUTS.calldownStreakCooldownS : tier.cooldownS;
    if (
      t - this.v.lastKillBanner <
      (escalation ? CALLOUTS.escalateGapS : CALLOUTS.killBannerGapS)
    )
      return;
    if (!this.v.ready(cdKey, t, cooldown)) {
      // the streak was called recently: a big kill inside it still gets its own line
      if (big && t - this.lastBigKill >= CALLOUTS.bigKillCooldownS) {
        this.lastBigKill = t;
        const down = big.replace(/ destroyed$/, " down");
        this.v.banner(
          this.v.h.spectator
            ? {
                key: "kill-big",
                text: down,
                sub: `${SIDE[f]} scores`,
                tone: "good",
                priority: 3,
                x: s.x,
                y: s.y,
              }
            : {
                key: "kill-big",
                text: down,
                say: `Enemy ${big}`,
                tone: "good",
                priority: 3,
                x: s.x,
                y: s.y,
              },
          t,
        );
      }
      return;
    }
    this.v.start(cdKey, t);
    if (big) this.lastBigKill = t;
    // a calldown's streak names it under the title (one line on a phone) and says it: "Sky Hammer: triple kill"
    const parts = [
      this.v.h.spectator ? SIDE[f] : null,
      power ? powerName(power) : null,
      big,
    ].filter((x): x is string => !!x);
    const sub = parts.length ? parts.join(" · ") : undefined;
    const said = power
      ? `${powerName(power)}: ${tier.text.toLowerCase()}`
      : tier.text;
    this.v.banner(
      {
        key: tier.key,
        text: tier.text,
        tone: tier.tone,
        priority: tier.priority,
        x: s.x,
        y: s.y,
        ...(sub ? { sub } : {}),
        // the caster says whose streak it is
        ...(this.v.h.spectator
          ? { say: `${said} for ${SIDE[f]}` }
          : power
            ? { say: said }
            : {}),
      },
      t,
    );
  }
}

/**
 * The calldown that made most of a streak (at least two kills and half of
 * them), or null when units did the work.
 */
export function streakPower(
  powers: readonly (PowerKind | null)[],
): PowerKind | null {
  const n = new Map<PowerKind, number>();
  for (const p of powers) if (p) n.set(p, (n.get(p) ?? 0) + 1);
  let best: PowerKind | null = null;
  let most = 0;
  for (const [p, k] of n)
    if (k > most) {
      best = p;
      most = k;
    }
  return best && most >= 2 && most * 2 >= powers.length ? best : null;
}
