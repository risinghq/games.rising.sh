import type { BattleRecord } from "../../arena/record";
import type { Command, Faction, World } from "../../sim/types";
import type { PairingResult } from "../pairing";
import { HASH_EVERY, battleRecord, duelEnd } from "../records";

declare const __SIM_HASH__: string | undefined;
/** The sim this build plays (vite.config.ts), or null outside a Vite build (tests). */
export const BUILD_SIM: string | null = typeof __SIM_HASH__ === "undefined" ? null : __SIM_HASH__;

/** A duel's two sides. */
export const OTHER: Record<Faction, Faction> = { blue: "red", red: "blue", green: "purple", purple: "green" };

/**
 * What the match did, for Save battle and the desync debug info: the turns as
 * stepped (blue's entry before red's on a tick) and a world hash every
 * HASH_EVERY ticks. A practice link also keeps the hash trail after every tick
 * (the relay smoke's window.__duel.trails): read from outside after each
 * frame it would miss every tick a frame stepped two of, which a lossy link's
 * stalls make common.
 */
export class MatchLog {
  readonly turns: [number, Faction, Command[]][] = [];
  private readonly hashes: [number, string][] = [];
  /** The hash trail after each tick stepped (index: the tick); null on a sound link. */
  private readonly trailLog: number[] | null;

  constructor(
    private readonly result: PairingResult,
    private readonly created: string,
    keepTrail: boolean
  ) {
    this.trailLog = keepTrail ? [] : null;
  }

  /** Tick `t` was stepped with `cmds`, the world hashing to `hash`; `trail` is the lockstep's. */
  stepped(t: number, cmds: readonly Command[], hash: string, trail: number | undefined): void {
    for (const side of ["blue", "red"] as const) {
      const theirs = cmds.filter((c) => c.faction === side);
      if (theirs.length > 0) this.turns.push([t, side, theirs]);
    }
    if (this.trailLog && trail !== undefined) this.trailLog[t] = trail;
    const tick = t + 1;
    if (tick % HASH_EVERY === 0) this.hashes.push([tick, hash]);
  }

  /** [tick, trail] after each tick stepped from `from` on (none on a sound link). */
  trails(from: number): [number, number][] {
    const out: [number, number][] = [];
    const log = this.trailLog ?? [];
    for (let t = Math.max(0, from); t < log.length; t++) if (log[t] !== undefined) out.push([t, log[t]!]);
    return out;
  }

  /** The match as a battle record: it replays exactly in the battle viewer. */
  record(w: World): BattleRecord {
    const r = this.result;
    const other = r.role === "host" ? "guest" : "host";
    const seats = { [r.local]: r.role, [OTHER[r.local]]: other } as Record<Faction, "host" | "guest">;
    // (the world's own resigned: null when both sides resigned, unset otherwise)
    const end = duelEnd(w.tick, w.winner ?? null, w.resigned);
    return battleRecord({ setup: r.setup, seats, turns: this.turns, hashes: this.hashes, tick: w.tick, end, sim: BUILD_SIM, created: this.created });
  }
}
