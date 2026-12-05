/**
 * What the radio and banners say about Goliaths: the Gantry's build, the
 * rollout, anchoring, weapon systems, the Condor lift, hits, losses and
 * kills. BattleCallouts hands it each Goliath event; the cooldowns, counts
 * and banner budget are the shared CalloutVoice's.
 */
import { goliathsOf } from "../../sim/goliath";
import type {
  Faction,
  FxEvent,
  GoliathWeapon,
  PowerKind,
} from "../../sim/types";
import { hqOf } from "../../sim/world";
import { baseGoliath } from "../awareness";
import { powerName, powerPhrase } from "../calldown-credit";
import type { CalloutVoice } from "./voice";
import { CALLOUTS, SIDE } from "./voice";

/** The Goliath's counters, as its rollout banner names them (GOLIATH.md tunes it against these). */
export const GOLIATH_COUNTERS = "Rocket Squads, Wasps, Lancers, Hornets";
/** Spoken names of the weapon systems a Goliath can lose (the machine guns never go offline). */
const GOLIATH_WORD: Partial<Record<GoliathWeapon, string>> = {
  mortars: "mortars",
  laser: "laser",
  cannons: "cannons",
};
/** "mortars", "mortars and laser", "mortars, laser and cannons". */
const listWords = (xs: readonly string[]): string =>
  xs.length <= 1
    ? (xs[0] ?? "")
    : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

export class GoliathCallouts {
  /** Each Goliath's weapon systems as last announced, so a reboot knocked back down isn't "down" twice. */
  private weaponState = new Map<
    number,
    Partial<Record<GoliathWeapon, "online" | "offline">>
  >();
  /** Goliaths whose lift just dropped them to their death: their death says "lost in the drop". */
  private droppedDead = new Set<number>();

  constructor(private v: CalloutVoice) {}

  /** A Goliath's death has been handled everywhere: forget what was tracked for it. */
  forget(id: number): void {
    this.weaponState.delete(id);
    this.droppedDead.delete(id);
  }

  /**
   * A Goliath under fire: "Our Goliath is under attack" off screen (on
   * screen too while it is our base or our last life), at P0 when it is the
   * last life — no HQ (fallen, or never built: Nomads) and no other Goliath —
   * since losing it loses the match. Spectators hear about a side's last life only.
   */
  hit(ev: Extract<FxEvent, { type: "hit" }>, t: number): void {
    const h = this.v.h;
    const w = h.world;
    const last = !hqOf(w, ev.faction) && goliathsOf(w, ev.faction).length <= 1;
    if (h.spectator) {
      const key = `goliath-attack-${ev.faction}`;
      if (last && this.v.ready(key, t, 40))
        this.v.say(
          {
            key,
            text: `${SIDE[ev.faction]} Goliath under attack`,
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
    if (ev.faction !== h.player) return;
    const g = w.units.get(ev.id)!;
    const seen = h.onScreen(ev.x, ev.y);
    // a walking Goliath fighting where the player is looking is no news
    if (seen && !baseGoliath(w, g)) return;
    const cd =
      CALLOUTS.cooldownS[seen ? "goliath-attack-seen" : "goliath-attack"];
    if (!this.v.ready("goliath-attack", t, cd)) return;
    // (the HUD's own "under attack" toast shows it: no caption)
    this.v.say(
      {
        key: "goliath-attack",
        text: "Our Goliath is under attack",
        priority: last ? 0 : 1,
        tone: "bad",
        x: ev.x,
        y: ev.y,
        caption: false,
      },
      t,
    );
    this.v.start("units-attack", t);
  }

  /** Our Goliath went down: a P1 banner (P0 once the HQ is gone and the rest of our Goliaths are all that's left). */
  lost(ev: Extract<FxEvent, { type: "death" }>, t: number): void {
    const h = this.v.h;
    const w = h.world;
    const dropped = this.droppedDead.has(ev.id);
    this.v.start("unit-lost", t); // (no "Goliath lost" radio line on top)
    if (w.winner) return; // our last one: the defeat line says it
    const last = !hqOf(w, h.player);
    const left = goliathsOf(w, h.player).length;
    const parts = [
      dropped ? "Lost in the drop" : null,
      last && left > 0
        ? left === 1
          ? "Our last Goliath fights on"
          : `${left} Goliaths left`
        : null,
    ];
    const sub = parts.filter((x): x is string => !!x).join(" · ");
    this.v.raise(
      {
        key: "goliath-lost",
        text: "Goliath lost",
        tone: "bad",
        priority: last ? 0 : 1,
        x: ev.x,
        y: ev.y,
        ...(sub ? { sub } : {}),
        ...(dropped ? { say: "Goliath lost in the drop" } : {}),
      },
      t,
    );
  }

  /**
   * A Goliath destroyed: always its own epic banner, never held back by the
   * big-kill cooldowns nor folded under a streak (a streak it ends gives way
   * to it). It names what is left when the HQ is already gone. The blow that
   * decides the match is left to the winner line and the finale.
   */
  kill(
    ev: Extract<FxEvent, { type: "death" }>,
    killer: Faction,
    t: number,
    power: PowerKind | null,
  ): void {
    const h = this.v.h;
    const w = h.world;
    if (w.winner) return;
    const victim = ev.faction;
    const label = ev.rank >= 3 ? "Elite Goliath" : "Goliath";
    const left = goliathsOf(w, victim).length;
    const leftNote =
      hqOf(w, victim) || left === 0
        ? null
        : left === 1
          ? "One Goliath left"
          : `${left} Goliaths left`;
    const dropped = this.droppedDead.has(ev.id)
      ? "Dropped from its lift"
      : null;
    const parts = (xs: (string | null)[]) =>
      xs.filter((x): x is string => !!x).join(" · ");
    if (h.spectator) {
      const sub = parts([
        `${SIDE[killer]} scores`,
        power ? powerName(power) : dropped,
        leftNote,
      ]);
      this.v.banner(
        {
          key: "kill-goliath",
          text: `${SIDE[victim]} ${label} down`,
          sub,
          tone: "epic",
          priority: 1,
          x: ev.x,
          y: ev.y,
        },
        t,
      );
      return;
    }
    const sub = parts([power ? powerName(power) : dropped, leftNote]);
    const how = power ? ` by ${powerPhrase(power)}` : "";
    this.v.banner(
      {
        key: "kill-goliath",
        text: `${label} down`,
        say: `Enemy ${label} destroyed${how}`,
        tone: "epic",
        priority: 1,
        x: ev.x,
        y: ev.y,
        ...(sub ? { sub } : {}),
      },
      t,
    );
  }

  /**
   * A Gantry starts a Goliath, or nears the end of one: the enemy's is a
   * warning banner, then a P1 radio line so "nearly complete" is heard over
   * any chatter. Ours needs no line: the queue shows it, "Goliath ready" says when.
   */
  build(ev: Extract<FxEvent, { type: "goliathBuild" }>, t: number): void {
    const h = this.v.h;
    const f = ev.faction;
    const started = ev.stage === "started";
    if (h.spectator) {
      const key = `${started ? "goliath-build" : "goliath-soon"}-${f}`;
      if (this.v.ready(key, t, 20))
        this.v.say(
          {
            key,
            text: `${SIDE[f]} Goliath ${started ? "in production" : "nearly complete"}`,
            priority: started ? 2 : 3,
            tone: "info",
            x: ev.x,
            y: ev.y,
            caption: true,
          },
          t,
        );
      return;
    }
    if (f === h.player) return;
    if (started) {
      if (this.v.ready("enemy-goliath-build", t))
        this.v.raise(
          {
            key: "enemy-goliath-build",
            text: "Enemy Goliath in production",
            sub: "Their Gantry has started one",
            tone: "bad",
            priority: 1,
            x: ev.x,
            y: ev.y,
          },
          t,
        );
    } else if (this.v.ready("enemy-goliath-soon", t))
      this.v.say(
        {
          key: "enemy-goliath-soon",
          text: "Enemy Goliath nearly complete",
          priority: 1,
          tone: "bad",
          x: ev.x,
          y: ev.y,
          caption: true,
          staleS: 6,
        },
        t,
      );
  }

  /**
   * A Goliath walks off its Gantry: theirs a warning banner naming its
   * counters; ours a radio line (P1, so it's heard: the player paid for it,
   * and it reports in itself, voices.ts), keeping the banners for the news
   * the player didn't make.
   */
  rollout(ev: Extract<FxEvent, { type: "goliathRollout" }>, t: number): void {
    const h = this.v.h;
    const f = ev.faction;
    if (h.spectator) {
      const key = `goliath-field-${f}`;
      if (this.v.ready(key, t, 10))
        this.v.raise(
          {
            key,
            text: `${SIDE[f]} Goliath on the field`,
            tone: "epic",
            priority: 2,
            x: ev.x,
            y: ev.y,
          },
          t,
        );
    } else if (f === h.player) {
      if (this.v.ready("goliath-ready", t))
        this.v.say(
          {
            key: "goliath-ready",
            text: "Goliath ready",
            priority: 1,
            tone: "good",
            x: ev.x,
            y: ev.y,
            caption: true,
          },
          t,
        );
    } else if (this.v.ready("enemy-goliath", t))
      this.v.raise(
        {
          key: "enemy-goliath",
          text: "Enemy Goliath on the field",
          sub: `Counter: ${GOLIATH_COUNTERS}`,
          tone: "bad",
          priority: 1,
          x: ev.x,
          y: ev.y,
        },
        t,
      );
  }

  /**
   * Walking ⇄ anchored: an enemy Goliath digging in (a base going up, maybe
   * on our doorstep) or packing up (the moment it's vulnerable); ours
   * anchored, captioned only when it happened off screen.
   */
  mode(ev: Extract<FxEvent, { type: "goliathMode" }>, t: number): void {
    const h = this.v.h;
    const f = ev.faction;
    if (h.spectator) {
      const key = `goliath-dig-${f}`;
      if (ev.mode === "anchoring" && this.v.ready(key, t, 20))
        this.v.say(
          {
            key,
            text: `${SIDE[f]} Goliath digging in`,
            priority: 2,
            tone: "info",
            x: ev.x,
            y: ev.y,
            caption: true,
          },
          t,
        );
      return;
    }
    if (f === h.player) {
      if (ev.mode === "anchored" && this.v.ready("goliath-anchored", t))
        this.v.say(
          {
            key: "goliath-anchored",
            text: "Goliath anchored",
            priority: 3,
            tone: "good",
            x: ev.x,
            y: ev.y,
            caption: !h.onScreen(ev.x, ev.y),
          },
          t,
        );
      return;
    }
    if (ev.mode === "anchoring" && this.v.ready("enemy-goliath-dig", t))
      this.v.say(
        {
          key: "enemy-goliath-dig",
          text: "Enemy Goliath digging in",
          priority: 2,
          tone: "bad",
          x: ev.x,
          y: ev.y,
          caption: true,
        },
        t,
      );
    else if (ev.mode === "packing" && this.v.ready("enemy-goliath-pack", t))
      this.v.say(
        {
          key: "enemy-goliath-pack",
          text: "Enemy Goliath packing up",
          priority: 3,
          tone: "info",
          x: ev.x,
          y: ev.y,
          caption: true,
        },
        t,
      );
  }

  /**
   * Weapon systems going offline (damage) or back online (repaired), one
   * line per Goliath and direction this tick ("Enemy Goliath: mortars and
   * laser down!"). Each system has its own key, so "mortars down" waiting in
   * the queue isn't overwritten by "laser down"; a reboot knocked back down
   * is not news (it never came back).
   */
  weapons(
    list: readonly Extract<FxEvent, { type: "goliathWeapon" }>[],
    t: number,
  ): void {
    const h = this.v.h;
    if (h.world.winner) return;
    const news = new Map<
      string,
      { ev: (typeof list)[number]; weapons: GoliathWeapon[] }
    >();
    for (const ev of list) {
      if (ev.state === "rebooting" || !GOLIATH_WORD[ev.weapon]) continue;
      let st = this.weaponState.get(ev.id);
      if (!st) this.weaponState.set(ev.id, (st = {}));
      if ((st[ev.weapon] ?? "online") === ev.state) continue;
      st[ev.weapon] = ev.state;
      const k = `${ev.id}:${ev.state}`;
      const n = news.get(k);
      if (n) n.weapons.push(ev.weapon);
      else news.set(k, { ev, weapons: [ev.weapon] });
    }
    const cd = CALLOUTS.cooldownS["goliath-weapon"];
    for (const { ev, weapons } of news.values()) {
      const f = ev.faction;
      const down = ev.state === "offline";
      const mine = !h.spectator && f === h.player;
      // each system's own key and cooldown, per side and direction
      const keyOf = (k: GoliathWeapon) =>
        h.spectator
          ? `goliath-${k}-${f}`
          : mine
            ? `goliath-${k}-${down ? "down" : "up"}`
            : `enemy-goliath-${k}${down ? "" : "-up"}`;
      if (h.spectator && !down) continue; // (casters call the losses)
      const fresh = weapons.filter((k) => this.v.ready(keyOf(k), t, cd));
      if (fresh.length === 0) continue;
      for (const k of fresh) this.v.start(keyOf(k), t);
      const what = listWords(fresh.map((k) => GOLIATH_WORD[k]!));
      const key = fresh.map(keyOf).join("+");
      const at = { x: ev.x, y: ev.y };
      if (h.spectator)
        this.v.say(
          {
            key,
            text: `${SIDE[f]} Goliath: ${what} down`,
            priority: 2,
            tone: "info",
            ...at,
            caption: true,
          },
          t,
        );
      else if (mine && down)
        this.v.say(
          {
            key,
            text: `Goliath ${what} offline`,
            priority: 1,
            tone: "bad",
            ...at,
            caption: true,
          },
          t,
        );
      else if (mine)
        this.v.say(
          {
            key,
            text: `Goliath ${what} back online`,
            priority: 3,
            tone: "good",
            ...at,
            caption: !h.onScreen(ev.x, ev.y),
          },
          t,
        );
      else if (down)
        this.v.say(
          {
            key,
            text: `Enemy Goliath: ${what} down!`,
            priority: 2,
            tone: "good",
            ...at,
            caption: true,
          },
          t,
        );
      else
        this.v.say(
          {
            key,
            text: `Enemy Goliath ${what} back online`,
            priority: 2,
            tone: "bad",
            ...at,
            caption: true,
          },
          t,
        );
    }
  }

  /**
   * Two Condors carrying a Goliath: airborne, and dropped when a Condor is
   * shot down (one dropped to its death is announced by its death: "lost in
   * the drop"). A planned set-down is no news.
   */
  lift(ev: Extract<FxEvent, { type: "goliathLift" }>, t: number): void {
    const h = this.v.h;
    const f = ev.faction;
    if (ev.state === "setDown") return;
    if (ev.state === "dropped" && ev.destroyed) {
      this.droppedDead.add(ev.id);
      return;
    }
    const hooked = ev.state === "hooked";
    const at = { x: ev.x, y: ev.y };
    if (h.spectator) {
      const key = `goliath-${hooked ? "airborne" : "dropped"}-${f}`;
      if (this.v.ready(key, t, 20))
        this.v.say(
          {
            key,
            text: `${SIDE[f]} Goliath ${hooked ? "airborne" : "dropped!"}`,
            priority: 2,
            tone: "info",
            ...at,
            caption: true,
          },
          t,
        );
      return;
    }
    if (f === h.player) {
      if (hooked && this.v.ready("goliath-airborne", t))
        this.v.say(
          {
            key: "goliath-airborne",
            text: "Goliath airborne",
            priority: 3,
            tone: "good",
            ...at,
            caption: !h.onScreen(ev.x, ev.y),
          },
          t,
        );
      else if (!hooked && this.v.ready("goliath-dropped", t))
        this.v.say(
          {
            key: "goliath-dropped",
            text: "Goliath dropped!",
            priority: 1,
            tone: "bad",
            ...at,
            caption: true,
          },
          t,
        );
      return;
    }
    if (hooked && this.v.ready("enemy-goliath-airborne", t))
      this.v.say(
        {
          key: "enemy-goliath-airborne",
          text: "Enemy Goliath airborne",
          priority: 2,
          tone: "bad",
          ...at,
          caption: true,
        },
        t,
      );
    else if (!hooked && this.v.ready("enemy-goliath-dropped", t))
      this.v.say(
        {
          key: "enemy-goliath-dropped",
          text: "Enemy Goliath dropped!",
          priority: 2,
          tone: "good",
          ...at,
          caption: true,
        },
        t,
      );
  }
}
