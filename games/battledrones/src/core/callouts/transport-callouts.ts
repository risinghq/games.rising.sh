/**
 * Condor drops: ours ("Troops deployed", a flavour line), the enemy's where
 * we can see it land (a warning), and a Condor of ours shot down: its
 * squads bailing out hurt, or lost with it over water or rock.
 */
import { isVisible } from "../../sim/fog";
import type { FxEvent } from "../../sim/types";
import type { CalloutVoice } from "./voice";
import { SIDE } from "./voice";

export class TransportCallouts {
  /** Squads aboard each Condor (from embark / disembark events), to tell what went down with one. */
  private aboard = new Map<number, number>();
  /** Squads already aboard when the match began (the island map) have been counted. */
  private seeded = false;

  constructor(private v: CalloutVoice) {}

  /** Call before the tick's other events: a Condor lost with its squads says so instead of "Squad lost". */
  events(fx: readonly FxEvent[], t: number): void {
    const h = this.v.h;
    if (!this.seeded) {
      // a match can start with squads already aboard (the island map): count them in
      this.seeded = true;
      for (const u of h.world.units.values())
        if (u.passengers?.length && !this.aboard.has(u.id))
          this.aboard.set(u.id, u.passengers.length);
    }
    let bailed: Set<number> | null = null;
    for (const ev of fx)
      if (ev.type === "disembark" && ev.bailout)
        (bailed ??= new Set()).add(ev.carrierId);
    for (const ev of fx) {
      if (ev.type === "embark")
        this.aboard.set(ev.carrierId, (this.aboard.get(ev.carrierId) ?? 0) + 1);
      else if (ev.type === "death" && ev.unitKind && this.aboard.has(ev.id)) {
        const n = this.aboard.get(ev.id)!;
        this.aboard.delete(ev.id);
        // (a bail-out is announced by its disembark below)
        if (
          n === 0 ||
          bailed?.has(ev.id) ||
          h.spectator ||
          ev.faction !== h.player ||
          !this.v.ready("condor-down", t)
        )
          continue;
        this.v.say(
          {
            key: "condor-down",
            text: `Condor down with ${n === 1 ? "a squad" : `${n} squads`} aboard`,
            priority: 1,
            tone: "bad",
            x: ev.x,
            y: ev.y,
            caption: true,
          },
          t,
        );
        this.v.start("squad-lost", t); // (the squads' own deaths are this news)
      } else if (ev.type === "lifeline") {
        // a free replacement Condor flying in (lifeline.ts)
        if (
          h.spectator ||
          ev.faction !== h.player ||
          !this.v.ready("lifeline", t, 10)
        )
          continue;
        this.v.say(
          {
            key: "lifeline",
            text: ev.squad
              ? "Replacement Condor inbound, a squad aboard"
              : "Replacement Condor inbound",
            priority: 2,
            tone: "good",
            x: ev.x,
            y: ev.y,
            caption: true,
          },
          t,
        );
      } else if (ev.type === "disembark") {
        const left = (this.aboard.get(ev.carrierId) ?? 0) - ev.unitIds.length;
        if (left > 0) this.aboard.set(ev.carrierId, left);
        else this.aboard.delete(ev.carrierId);
        this.dropped(ev, t);
      }
    }
  }

  private dropped(
    ev: Extract<FxEvent, { type: "disembark" }>,
    t: number,
  ): void {
    const h = this.v.h;
    if (h.spectator) {
      const key = `drop-${ev.faction}`;
      if (!ev.bailout && this.v.ready(key, t, 30))
        this.v.say(
          {
            key,
            text: `${SIDE[ev.faction]} troops landing`,
            priority: 3,
            tone: "info",
            x: ev.x,
            y: ev.y,
            caption: true,
          },
          t,
        );
      return;
    }
    if (ev.faction === h.player) {
      if (ev.bailout) {
        if (this.v.ready("condor-down", t))
          this.v.say(
            {
              key: "condor-down",
              text: "Condor down! Troops bailing out",
              priority: 1,
              tone: "bad",
              x: ev.x,
              y: ev.y,
              caption: true,
            },
            t,
          );
      } else if (this.v.ready("troops-deployed", t))
        this.v.say(
          {
            key: "troops-deployed",
            text: "Troops deployed",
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
    // the enemy lands troops where we can see it
    if (
      ev.bailout ||
      !isVisible(h.world, h.player, Math.floor(ev.x), Math.floor(ev.y)) ||
      !this.v.ready("enemy-drop", t)
    )
      return;
    this.v.say(
      {
        key: "enemy-drop",
        text: "Enemy troops landing!",
        priority: 1,
        tone: "bad",
        x: ev.x,
        y: ev.y,
        caption: true,
        staleS: 3,
      },
      t,
    );
  }
}
