import type { Command } from "../../sim/types";

type CommandType = Command["type"];
const MOVE_REPLACES: ReadonlySet<CommandType> = new Set([
  "move",
  "attackMove",
  "attack",
  "harvest",
  "stop",
]);
/**
 * The queued orders a newer one of each type replaces outright, unit by unit
 * (sim.ts applyCommand). A move or attackMove resets everything those set:
 * the order, the path, the auto-target, a lift's destination, and it packs an
 * anchored Goliath up. An attack sets less than a move (no auto-target reset,
 * nothing for a unit on a lift), so it replaces only attacks, and a stop (no
 * pack-up) only stops. A harvest replaces nothing: the sim skips it off a
 * resource field or for a unit that isn't a harvester.
 */
const REPLACES: Partial<Record<CommandType, ReadonlySet<CommandType>>> = {
  move: MOVE_REPLACES,
  attackMove: MOVE_REPLACES,
  attack: new Set(["attack"]),
  stop: new Set(["stop"]),
};

/** Every unit a command names: its unit list, and a Condor boarded or a Goliath lifted. */
function namedUnits(c: Command): number[] {
  const ids = "unitIds" in c ? c.unitIds.slice() : [];
  if (c.type === "board") ids.push(c.carrierId);
  if (c.type === "lift") ids.push(c.goliathId);
  return ids;
}

export interface Queued {
  command: Command;
  /** The tick it was drained on (the oldest of the orders it replaced). */
  at: number;
  /** Per unit, when that unit started waiting, for a command that took over orders it replaced. */
  since?: ReadonlyMap<number, number>;
}

/** Canonical commands waiting to be sealed into a turn, with the replacement rules of the sender. */
export class OrderQueue {
  private readonly items: Queued[] = [];

  get length(): number {
    return this.items.length;
  }

  front(): Queued | undefined {
    return this.items[0];
  }

  shift(): void {
    this.items.shift();
  }

  /** The tick the oldest waiting command counts from, or `none` when the queue is empty. */
  oldestAt(none: number): number {
    return this.items.reduce((t, q) => Math.min(t, q.at), none);
  }

  /**
   * Queue the canonical pieces of one drained command. A resign goes to the
   * front. A command that replaces others (REPLACES) first drops each queued
   * order it makes pointless: one of a type it replaces, all of whose units it
   * names, with nothing queued between them naming any of those units (that
   * order would still have to run first). Walking back from the newest, every
   * unit a kept command names is blocked, so for each unit only the run of
   * orders right before this one goes, and its own history is unchanged but
   * for orders that would have been overridden. Each piece keeps when each of
   * its units started waiting (the drain tick of the oldest order it lost),
   * and the pieces whose units have waited longest go first, so queuedTicks
   * still says how long a unit has waited for an order.
   */
  add(pieces: readonly Command[], at: number): void {
    const head = pieces[0];
    if (!head) return;
    if (head.type === "resign") {
      // (the world is decided on the tick it lands: whatever waits behind it no longer matters)
      this.items.unshift({ command: head, at });
      return;
    }
    const replaces = REPLACES[head.type];
    if (!replaces) {
      for (const k of pieces) this.items.push({ command: k, at });
      return;
    }
    const named = new Set(pieces.flatMap(namedUnits));
    const blocked = new Set<number>();
    /** Units whose replaced order hadn't gone out, and since when they've waited for one. */
    const waiting = new Map<number, number>();
    for (let i = this.items.length - 1; i >= 0; i--) {
      const q = this.items[i]!;
      const ids = namedUnits(q.command);
      if (!ids.some((id) => named.has(id))) continue;
      if (
        replaces.has(q.command.type) &&
        ids.every((id) => named.has(id) && !blocked.has(id))
      ) {
        this.items.splice(i, 1);
        for (const id of ids)
          waiting.set(
            id,
            Math.min(waiting.get(id) ?? at, q.since?.get(id) ?? q.at),
          );
      } else for (const id of ids) blocked.add(id);
    }
    // the units that have waited longest go first: in id order the last pieces would lose every time to the
    // first ones whenever orders come faster than the window lets one whole order out
    const queued = pieces.map((command) => {
      const since = new Map<number, number>();
      for (const id of namedUnits(command)) {
        const t = waiting.get(id);
        if (t !== undefined) since.set(id, t);
      }
      return {
        command,
        at: Math.min(at, ...since.values()),
        since: since.size ? since : undefined,
      };
    });
    queued.sort((p, q) => p.at - q.at); // (stable: equal waits keep their order)
    this.items.push(...queued);
  }
}
