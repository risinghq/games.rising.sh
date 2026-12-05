/**
 * Battle callouts: the engine-free rules behind the radio announcer and the
 * kill-streak banners. BattleCallouts watches the sim's fx stream (plus a
 * little world state) and decides *what* is worth saying; RadioQueue decides
 * *when* (priority, a minimum gap, stale lines dropped). announcer.ts does
 * the talking. Everything here is unit-tested (tests/voices.test.ts).
 *
 * The detectors that grew their own state are collaborators sharing one
 * CalloutVoice: GoliathCallouts, KillCallouts, TransportCallouts and
 * AirCallouts. What is left here is the base, the units and the match's end.
 */
import { BUILDINGS, TICK_RATE, UNITS } from "../../sim/balance";
import { goliathsOf } from "../../sim/goliath";
import { isMulti } from "../../sim/sides";
import type { Faction, FxEvent } from "../../sim/types";
import { calldownThreatens } from "../awareness";
import {
  CalldownCredit,
  powerName,
  powerPhrase,
  type CalldownKill,
} from "../calldown-credit";
import { AirCallouts } from "./air-callouts";
import { GoliathCallouts } from "./goliath-callouts";
import { KillCallouts } from "./kill-callouts";
import type { RadioCueKey } from "./radio";
import { TransportCallouts } from "./transport-callouts";
import { CALLOUTS, CalloutVoice, SIDE, type CalloutHooks } from "./voice";

const enemyOf = (f: Faction): Faction => (f === "blue" ? "red" : "blue");

/** "The Goliath fights on" / "The Goliaths fight on". */
const fightsOn = (n: number): string =>
  n > 1 ? "Goliaths fight on" : "Goliath fights on";

/**
 * Turns the fx stream into announcer lines and kill banners. Feed it each
 * tick's events with events(); it also polls a little world state there
 * (construction ready, visible aircraft, the winner).
 */
export class BattleCallouts {
  private v: CalloutVoice;
  private goliath: GoliathCallouts;
  private kills: KillCallouts;
  private transport: TransportCallouts;
  private air: AirCallouts;
  /** Names the Barrage / Sky Hammer behind a kill (calldown-credit.ts). */
  private credit: CalldownCredit;
  private ownDeaths: number[] = [];
  private wasReady = false;
  /** An enemy strike we warned about lands about now: its hits are that news, not new news. */
  private strikeQuietUntil = -Infinity;
  private ended = false;

  constructor(h: CalloutHooks) {
    this.v = new CalloutVoice(h);
    this.goliath = new GoliathCallouts(this.v);
    this.kills = new KillCallouts(this.v, this.goliath);
    this.transport = new TransportCallouts(this.v);
    this.air = new AirCallouts(this.v);
    this.credit = new CalldownCredit(h.world);
  }

  /** Feed one tick's events at sim time `t` (seconds). */
  events(fx: readonly FxEvent[], t: number): void {
    if (this.ended) return;
    this.transport.events(fx, t); // (first: a Condor lost with its squads says so instead of "Squad lost")
    let weapons: Extract<FxEvent, { type: "goliathWeapon" }>[] | null = null;
    for (const ev of fx) {
      const by = this.credit.see(ev);
      if (ev.type === "hit") this.hit(ev, t);
      else if (ev.type === "death") this.death(ev, t, by);
      else if (ev.type === "rankUp") this.rankUp(ev.id, t);
      else if (ev.type === "calldown") this.calldown(ev, t);
      // Goliaths and Gantries are always visible to the enemy: their news needs no fog check
      else if (ev.type === "goliathBuild") this.goliath.build(ev, t);
      else if (ev.type === "goliathRollout") this.goliath.rollout(ev, t);
      else if (ev.type === "goliathMode") this.goliath.mode(ev, t);
      else if (ev.type === "goliathLift") this.goliath.lift(ev, t);
      else if (ev.type === "goliathWeapon") (weapons ??= []).push(ev); // (one line for systems lost together)
      else if (ev.type === "eliminated") this.knockedOut(ev, t);
    }
    if (weapons) this.goliath.weapons(weapons, t);
    this.poll(t, fx);
  }

  /** The awareness layer just warned of an inbound raid (awareness.ts). */
  inbound(domain: "air" | "ground" | "mixed", t: number): void {
    this.air.inbound(domain, t);
  }

  /** A free-for-all: a side is out. Everyone hears it; the side itself hears it its own way. */
  private knockedOut(
    ev: Extract<FxEvent, { type: "eliminated" }>,
    t: number,
  ): void {
    const h = this.v.h;
    if (ev.left <= 1) return; // (the last one standing: the match's end says it)
    const mine = !h.spectator && ev.faction === h.player;
    const byUs = !h.spectator && ev.by === h.player;
    const by = ev.by ? (byUs ? "by us" : `by ${SIDE[ev.by]}`) : "";
    this.v.raise(
      {
        key: `out-${ev.faction}`,
        text: mine
          ? "We're out of the fight"
          : `${SIDE[ev.faction]} knocked out`,
        sub: mine
          ? `Our base has fallen${by ? ` ${by}` : ""} · ${ev.left} sides fight on`
          : `${by ? `${by.charAt(0).toUpperCase()}${by.slice(1)} · ` : ""}${ev.left} sides left`,
        tone: mine ? "bad" : byUs ? "epic" : "info",
        priority: 1,
      },
      t,
    );
  }

  /** An outside cue (HUD): "no-scrap", or "cant-build" for a refused placement. */
  cue(key: RadioCueKey, t: number): void {
    if (this.v.h.spectator || this.ended) return;
    if (key === "no-scrap" && this.v.ready("no-scrap", t))
      this.v.say(
        {
          key,
          text: "Insufficient scrap",
          priority: 3,
          tone: "info",
          caption: false,
        },
        t,
      );
    if (key === "cant-build" && this.v.ready("cant-build", t))
      this.v.say(
        {
          key,
          text: "Cannot build there",
          priority: 3,
          tone: "info",
          caption: false,
        },
        t,
      );
  }

  // -------------------------------------------------------------- events --

  private hit(ev: Extract<FxEvent, { type: "hit" }>, t: number): void {
    const v = this.v;
    const h = v.h;
    if (ev.building) {
      const b = h.world.buildings.get(ev.id);
      if (!b) return;
      if (b.kind === "hq") {
        if (h.spectator) {
          const key = `hq-attack-${b.faction}`;
          if (v.ready(key, t, 40))
            v.say(
              {
                key,
                text: `${SIDE[b.faction]} HQ under attack`,
                priority: 1,
                tone: "bad",
                x: ev.x,
                y: ev.y,
                caption: true,
              },
              t,
            );
          return;
        }
        if (b.faction !== h.player) return;
        // in view, the player already knows: remind less often
        const seen = h.onScreen(ev.x, ev.y);
        if (
          v.ready(
            "hq-attack",
            t,
            seen
              ? CALLOUTS.cooldownS["hq-attack-seen"]
              : CALLOUTS.cooldownS["hq-attack"],
          )
        ) {
          v.say(
            {
              key: "hq-attack",
              text: "Warning: our HQ is under attack",
              priority: 0,
              tone: "bad",
              x: ev.x,
              y: ev.y,
              caption: false,
            },
            t,
          );
          v.start("base-attack", t);
        }
        return;
      }
      if (h.spectator || b.faction !== h.player || t < this.strikeQuietUntil)
        return;
      if (
        !h.onScreen(ev.x, ev.y) &&
        v.ready("base-attack", t) &&
        v.ready("hq-attack", t, 8)
      )
        v.say(
          {
            key: "base-attack",
            text: "Our base is under attack",
            priority: 1,
            tone: "bad",
            x: ev.x,
            y: ev.y,
            caption: false,
          },
          t,
        );
      return;
    }
    const g = h.world.units.get(ev.id);
    if (g?.goliath) {
      this.goliath.hit(ev, t);
      return;
    }
    if (
      h.spectator ||
      ev.faction !== h.player ||
      h.onScreen(ev.x, ev.y) ||
      t < this.strikeQuietUntil
    )
      return;
    if (v.ready("units-attack", t) && v.ready("squad-lost", t, 10))
      v.say(
        {
          key: "units-attack",
          text: "Our units are under fire",
          priority: 2,
          tone: "bad",
          x: ev.x,
          y: ev.y,
          caption: false,
        },
        t,
      );
  }

  private death(
    ev: Extract<FxEvent, { type: "death" }>,
    t: number,
    by: CalldownKill | null,
  ): void {
    const v = this.v;
    const h = v.h;
    const victim = ev.faction;
    // (a free-for-all's killer is whoever made the kill, when known: any of three)
    const multi = isMulti(h.world);
    const killer: Faction | null = multi
      ? (ev.by ?? by?.faction ?? null)
      : enemyOf(victim);
    if (ev.buildingKind) {
      if (ev.buildingKind === "hq") {
        this.hqFell(ev, t, by);
        return;
      }
      const name = BUILDINGS[ev.buildingKind].name;
      if (by && !h.spectator && killer === h.player) {
        // our strike flattened a building: worth a cheer, not just a radio line —
        // under the strike's own streak banner if it's about to call one
        if (this.kills.foldIntoStreak(killer, `${name} destroyed`)) {
          v.start("structure-killed", t);
          return;
        }
        if (t - v.lastKillBanner >= CALLOUTS.killBannerGapS) {
          v.start("structure-killed", t);
          v.banner(
            {
              key: "calldown-hit",
              text: "Direct hit!",
              sub: `${powerName(by.power)}: enemy ${name} destroyed`,
              tone: "good",
              priority: 3,
              x: ev.x,
              y: ev.y,
            },
            t,
          );
          return;
        }
      }
      if (h.spectator) {
        const key = `structure-killed-${victim}`;
        if (v.ready(key, t, 20))
          v.say(
            {
              key,
              text: `${SIDE[victim]} ${name} destroyed`,
              priority: 2,
              tone: "info",
              x: ev.x,
              y: ev.y,
              caption: true,
            },
            t,
          );
      } else if (victim === h.player) {
        if (v.ready("structure-lost", t))
          v.say(
            {
              key: "structure-lost",
              text: `Structure lost: ${name}`,
              priority: 1,
              tone: "bad",
              x: ev.x,
              y: ev.y,
              caption: true,
            },
            t,
          );
      } else if (
        (!multi || killer === h.player) &&
        v.ready("structure-killed", t)
      ) {
        v.say(
          {
            key: "structure-killed",
            text: `Enemy ${name} destroyed`,
            priority: 2,
            tone: "good",
            x: ev.x,
            y: ev.y,
            caption: true,
          },
          t,
        );
      }
      return;
    }
    const kind = ev.unitKind;
    if (!kind) return;
    if (killer && (h.spectator || killer === h.player))
      this.kills.kill(ev, killer, t, by?.power ?? null);
    // (a Goliath is always said, on screen or off, and never folded into "Squad lost")
    if (!h.spectator && victim === h.player) {
      if (kind === "goliath") this.goliath.lost(ev, t);
      else this.loss(ev, t);
    }
    this.goliath.forget(ev.id);
  }

  /**
   * An HQ fell. When that decides the match the winner line says it; when a
   * Goliath fights on (GOLIATH.md: a side is beaten only once its HQ and all
   * its Goliaths are gone), it is a banner: ours a P0 warning, theirs a
   * cheer that names what is left to win.
   */
  private hqFell(
    ev: Extract<FxEvent, { type: "death" }>,
    t: number,
    by: CalldownKill | null,
  ): void {
    const v = this.v;
    const h = v.h;
    const w = h.world;
    if (w.winner) return; // the winner line covers it
    const f = ev.faction;
    const n = goliathsOf(w, f).length;
    // a free-for-all: an HQ with no Goliath to fight on is a side knocked out, and its own banner says so (knockedOut)
    const multi = isMulti(w);
    if (multi && n === 0) return;
    if (h.spectator)
      v.raise(
        {
          key: `hq-fell-${f}`,
          text: `${SIDE[f]} HQ destroyed`,
          sub: `${SIDE[f]}'s ${fightsOn(n)}`,
          tone: "epic",
          priority: 1,
          x: ev.x,
          y: ev.y,
        },
        t,
      );
    else if (f === h.player)
      v.raise(
        {
          key: "hq-fell",
          text: "Our HQ has fallen",
          sub: `The ${fightsOn(n)}`,
          tone: "bad",
          priority: 0,
          x: ev.x,
          y: ev.y,
        },
        t,
      );
    else {
      // our kill: a banner like any other big kill (it spaces out the streak banners after it)
      v.start("enemy-hq-fell", t);
      v.banner(
        {
          key: "enemy-hq-fell",
          text: multi ? `${SIDE[f]} HQ destroyed` : "Enemy HQ destroyed",
          sub: multi
            ? `Destroy its ${n > 1 ? "Goliaths" : "Goliath"} to knock ${SIDE[f]} out`
            : `Destroy their ${n > 1 ? "Goliaths" : "Goliath"} to win`,
          tone: "epic",
          priority: 1,
          x: ev.x,
          y: ev.y,
          ...(by
            ? { say: `Enemy HQ destroyed by ${powerPhrase(by.power)}` }
            : {}),
        },
        t,
      );
    }
  }

  /** One of ours died: squad losses, harvesters and expensive hulls. */
  private loss(ev: Extract<FxEvent, { type: "death" }>, t: number): void {
    const v = this.v;
    const d = this.ownDeaths;
    d.push(t);
    while (d.length && t - d[0]! > CALLOUTS.squadWindowS) d.shift();
    if (d.length >= CALLOUTS.squadDeaths && v.ready("squad-lost", t)) {
      d.length = 0;
      v.say(
        {
          key: "squad-lost",
          text: "Squad lost",
          priority: 1,
          tone: "bad",
          x: ev.x,
          y: ev.y,
          caption: true,
        },
        t,
      );
      return;
    }
    if (v.h.onScreen(ev.x, ev.y) || !v.ready("squad-lost", t, 4)) return;
    const kind = ev.unitKind!;
    if (kind === "harvester") {
      if (v.ready("harvester-lost", t))
        v.say(
          {
            key: "harvester-lost",
            text: "Harvester lost",
            priority: 2,
            tone: "bad",
            x: ev.x,
            y: ev.y,
            caption: true,
          },
          t,
        );
    } else if (
      (ev.value >= CALLOUTS.bigLossValue || ev.rank >= 2) &&
      v.ready("unit-lost", t)
    ) {
      const vet = ev.rank >= 2 ? "Veteran " : "";
      v.say(
        {
          key: "unit-lost",
          text: `${vet}${UNITS[kind].name} lost`,
          priority: 2,
          tone: "bad",
          x: ev.x,
          y: ev.y,
          caption: true,
        },
        t,
      );
    }
  }

  private rankUp(id: number, t: number): void {
    const v = this.v;
    const h = v.h;
    if (h.spectator) return;
    const u = h.world.units.get(id);
    if (!u || u.faction !== h.player || u.rank < 2 || !v.ready("promoted", t))
      return;
    const text =
      u.rank >= 3
        ? `${UNITS[u.kind].name} promoted to elite`
        : `${UNITS[u.kind].name} promoted`;
    v.say(
      {
        key: "promoted",
        text,
        priority: 3,
        tone: "good",
        x: u.x,
        y: u.y,
        caption: true,
      },
      t,
    );
  }

  /** An enemy calldown aimed at our units or buildings: say what's coming while there's time to move. */
  private calldown(
    ev: Extract<FxEvent, { type: "calldown" }>,
    t: number,
  ): void {
    const v = this.v;
    const h = v.h;
    if (h.spectator || ev.faction === h.player) return;
    if (!calldownThreatens(h.world, h.player, ev.x, ev.y, ev.radius)) return;
    // when it lands, "our units are under fire" would only repeat the warning
    this.strikeQuietUntil = Math.max(
      this.strikeQuietUntil,
      ev.landTick / TICK_RATE + 1.5,
    );
    const line = CALLOUTS.calldownLines[ev.power]; // (the Sky Hammer has its own spoken banner)
    if (!line || !v.ready(line.key, t)) return;
    // the siren, the red circle and (off screen) a ticker line already show it: no caption
    v.say(
      {
        key: line.key,
        text: line.text,
        priority: 1,
        tone: "bad",
        x: ev.x,
        y: ev.y,
        caption: false,
        staleS: line.staleS,
      },
      t,
    );
  }

  // ---------------------------------------------------------------- poll --

  private poll(t: number, fx: readonly FxEvent[]): void {
    const v = this.v;
    const h = v.h;
    const w = h.world;
    if (w.winner) {
      this.ended = true;
      this.sayEnd(fx, t);
      return;
    }
    this.kills.flush(t);
    if (!h.spectator) {
      const ready = !!w.factions[h.player].pending?.ready;
      if (ready && !this.wasReady)
        v.say(
          {
            key: "construction",
            text: "Construction complete",
            priority: 3,
            tone: "good",
            caption: false,
          },
          t,
        );
      this.wasReady = ready;
    }
    this.air.poll(t);
  }

  /** The match is over: one last line, the victory, the defeat or the draw. */
  private sayEnd(fx: readonly FxEvent[], t: number): void {
    const v = this.v;
    const h = v.h;
    const w = h.world;
    const winner = w.winner!;
    // an op that ends on its objective is narrated by its own op-complete /
    // op-failed banner (spoken like any banner), so say nothing over it
    if (w.ops?.result?.byGoal) return;
    if (winner === "draw") {
      // Robot Love (rules.ts): two enemy Goliaths met and fell in love. Nobody won and nobody lost,
      // for players and spectators alike: its own last word, never a victory or a defeat
      const text = w.love
        ? "They fell in love. The battle is a draw."
        : "The battle is a draw.";
      v.say(
        {
          key: "draw",
          text,
          priority: 0,
          tone: "good",
          caption: false,
          ...(w.love ? { x: w.love.x, y: w.love.y } : {}),
        },
        t,
      );
      return;
    }
    // what fell last: the HQ, or (the HQ long gone, or never there: Nomads) the last Goliath — the finale banner words it the same way
    // (a free-for-all's loser: the last side knocked out)
    const lastOut: Faction = isMulti(w)
      ? (w.out?.at(-1)?.faction ?? enemyOf(winner))
      : enemyOf(winner);
    const byGoliath = decidedByGoliath(fx, lastOut);
    if (w.survival) {
      // (watched or played, Last Stand only ends one way: matches the banner and the lament)
      const text = byGoliath
        ? "Base overrun. The last Goliath has fallen."
        : "Base overrun. The HQ has fallen.";
      v.say(
        { key: "defeat", text, priority: 0, tone: "bad", caption: false },
        t,
      );
      return;
    }
    const loser = SIDE[lastOut];
    const text = h.spectator
      ? `${byGoliath ? `${loser}'s last Goliath destroyed. ` : ""}${SIDE[winner]} wins the battle`
      : isMulti(w)
        ? winner === h.player
          ? "Last rival knocked out. Victory!"
          : lastOut === h.player
            ? `We're out. ${SIDE[winner]} wins the battle.`
            : `${SIDE[winner]} wins the battle.`
        : winner === h.player
          ? byGoliath
            ? "Last enemy Goliath destroyed. Victory!"
            : "Enemy HQ destroyed. Victory!"
          : byGoliath
            ? "Our last Goliath has fallen. Mission failed."
            : "Our HQ has fallen. Mission failed.";
    v.say(
      {
        key: winner === h.player || h.spectator ? "victory" : "defeat",
        text,
        priority: 0,
        tone: winner === h.player || h.spectator ? "epic" : "bad",
        caption: false,
      },
      t,
    );
  }
}

/**
 * Did the deciding tick's deaths end it with `loser`'s last Goliath rather
 * than its HQ? (A side is beaten when its HQ falls with no Goliath left, or
 * its last Goliath falls with the HQ long gone; when both go in one tick the
 * HQ is what fell last.) The radio's winner line and the finale banner word
 * the end by it.
 */
export function decidedByGoliath(
  fx: readonly FxEvent[],
  loser: Faction,
): boolean {
  let goliath = false;
  for (const ev of fx) {
    if (ev.type !== "death" || ev.faction !== loser) continue;
    if (ev.buildingKind === "hq") return false;
    if (ev.unitKind === "goliath") goliath = true;
  }
  return goliath;
}
