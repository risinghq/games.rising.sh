import type { Command, World } from "../../sim/types";
import { buildView, type BuildView } from "./build-view";
import { PLAYER } from "./side";
import { ordersAhead, sameOrder, type OrdersAhead } from "./orders-ahead";

/**
 * The player's orders between the tap and the sim: the queue drained each
 * tick, and, while an interactive feed (a sound duel) carries them, the
 * orders drained but not applied yet, oldest first, each with the tick it was
 * drained on. They land D ticks after the tap, or later while the link holds
 * them up. Without a feed (single player, replays) orders apply at the next
 * tick and `flights` stays null. The build bar counts the orders in flight as
 * applied (view()), and so do the Controller's own reads (ahead()); the feed
 * takes each off as the tick it lands in is stepped (landed()), and those it
 * knows can no longer land (settled()).
 */
export class PlayerOrders {
  private queue: Command[] = [];
  private flights: { c: Command; at: number }[] | null = null;
  /** Bumped whenever the orders not applied yet change: ahead() is rebuilt on the next read. */
  private version = 0;
  private aheadAt = "";
  private aheadCache: OrdersAhead | null = null;

  push(cmd: Command): void {
    this.queue.push(cmd);
    this.version++;
  }

  drain(tick: number): Command[] {
    const cmds = this.queue;
    this.queue = [];
    if (this.flights) for (const c of cmds) this.flights.push({ c, at: tick });
    this.version++;
    return cmds;
  }

  /** Track orders in flight from now on (an interactive feed). */
  trackInFlight(): void {
    this.flights ??= [];
  }

  /** The orders on their way, oldest first (null without an interactive feed). */
  get inFlight(): Command[] | null {
    return this.flights?.map((f) => f.c) ?? null;
  }

  /**
   * This side's commands that a step just applied: their in-flight copies
   * come off, the oldest of each that matches, as the lockstep keeps their
   * order. The codec splits a long unit list into pieces the lockstep may
   * seal into turns of their own: each piece takes just its units off.
   */
  landed(applied: readonly Command[]): void {
    const fl = this.flights;
    if (!fl?.length) return;
    for (const c of applied) {
      if (!("unitIds" in c)) {
        const i = fl.findIndex((f) => sameOrder(f.c, c));
        if (i >= 0) fl.splice(i, 1);
        continue;
      }
      let left: readonly number[] = c.unitIds;
      for (let i = 0; i < fl.length && left.length > 0; i++) {
        const f = fl[i]!.c;
        if (
          !("unitIds" in f) ||
          !sameOrder(f, c) ||
          !f.unitIds.some((id) => left.includes(id))
        )
          continue;
        const rest = f.unitIds.filter((id) => !left.includes(id));
        left = left.filter((id) => !f.unitIds.includes(id));
        if (rest.length > 0)
          fl[i] = { c: { ...f, unitIds: rest }, at: fl[i]!.at };
        else fl.splice(i--, 1);
      }
    }
    this.version++;
  }

  /**
   * Everything drained on tick `through` or before has landed or never will
   * (the feed knows: the lockstep had none of it waiting, and its turn is
   * stepped): what is still in flight from then was replaced in the
   * lockstep's queue before it went out, and comes off.
   */
  settled(through: number): void {
    const fl = this.flights;
    if (!fl?.length || fl[0]!.at > through) return;
    this.flights = fl.filter((f) => f.at > through);
    this.version++;
  }

  /** No order on its way will land (the match ended without a result). */
  dropInFlight(): void {
    this.flights?.splice(0);
    this.version++;
  }

  /** The player's construction, scrap and queues as the build bar shows them (BuildView). */
  view(world: World): BuildView {
    return buildView(world, PLAYER, this.unapplied());
  }

  /**
   * The player's units as the Controller reads them (OrdersAhead): with an
   * interactive feed, as the orders not applied yet leave them; else the
   * world's. Built once per tick and change of orders.
   */
  ahead(world: World): OrdersAhead {
    if (!this.flights) return ordersAhead(world, null);
    const at = `${world.tick}/${this.version}`;
    if (at !== this.aheadAt || !this.aheadCache) {
      this.aheadCache = ordersAhead(world, this.unapplied());
      this.aheadAt = at;
    }
    return this.aheadCache;
  }

  /** The orders not applied yet: those in flight, then those not drained yet (a stall drains nothing). */
  private unapplied(): Command[] | null {
    return this.flights && [...this.flights.map((f) => f.c), ...this.queue];
  }
}
