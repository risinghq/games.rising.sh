import { TICK_RATE } from "../../sim/balance";

export const SPEED = {
  /** Speeds the chip cycles through (spectators add 4×). */
  speeds: [1, 1.5, 2],
  spectatorSpeeds: [1, 1.5, 2, 4],
  /** Press-and-hold the clock: at least this fast while held. */
  holdSpeed: 3,
  /** Sim ticks at most per rendered frame, so a slow phone can't spiral. */
  maxTicksPerFrame: 8,
  /** A frame longer than this (tab switch, GC hitch) counts as this long. */
  maxFrameMs: 250,
} as const;

const TICK_MS = 1000 / TICK_RATE;

/**
 * How many sim ticks this frame runs, given the carried accumulator (ms of
 * sim time owed), the real frame time and the game speed. Over the cap, the
 * backlog is dropped rather than carried, so a slow device slows the game
 * down instead of spiralling into ever longer frames.
 */
export function planTicks(
  acc: number,
  deltaMs: number,
  speed: number,
): { ticks: number; acc: number } {
  let a = acc + Math.min(Math.max(0, deltaMs), SPEED.maxFrameMs) * speed;
  const ticks = Math.min(SPEED.maxTicksPerFrame, Math.floor(a / TICK_MS));
  a -= ticks * TICK_MS;
  if (a >= TICK_MS) a %= TICK_MS;
  return { ticks, acc: a };
}

export const SPEED_KEY = "battledrones.speed";

/** Stored speeds: one for playing, one for watching AI vs AI. */
export interface StoredSpeed {
  play: number;
  watch: number;
}

export function parseSpeed(raw: string | null): StoredSpeed {
  const s: StoredSpeed = { play: 1, watch: 1 };
  if (!raw) return s;
  try {
    const o = JSON.parse(raw) as Partial<
      Record<keyof StoredSpeed, unknown>
    > | null;
    if (o && typeof o === "object") {
      if (
        typeof o.play === "number" &&
        (SPEED.speeds as readonly number[]).includes(o.play)
      )
        s.play = o.play;
      if (
        typeof o.watch === "number" &&
        (SPEED.spectatorSpeeds as readonly number[]).includes(o.watch)
      )
        s.watch = o.watch;
    }
  } catch {
    /* junk: defaults */
  }
  return s;
}

/** The match's game speed: a chosen base speed plus hold-to-fast-forward. */
export class GameSpeed {
  /** The chip's setting (1, 1.5, 2; spectators also 4). */
  base: number;
  /** The clock is being held down. */
  held = false;
  private stored: StoredSpeed;

  constructor(
    readonly spectator: boolean,
    raw: string | null = null,
  ) {
    this.stored = parseSpeed(raw);
    this.base = spectator ? this.stored.watch : this.stored.play;
  }

  get options(): readonly number[] {
    return this.spectator ? SPEED.spectatorSpeeds : SPEED.speeds;
  }

  /** The speed the sim runs at right now. */
  get value(): number {
    return this.held ? Math.max(this.base, SPEED.holdSpeed) : this.base;
  }

  /** Step the chip to the next speed (wrapping); returns the new base. */
  cycle(): number {
    const o = this.options;
    const i = o.indexOf(this.base);
    this.base = o[(i + 1) % o.length]!;
    if (this.spectator) this.stored.watch = this.base;
    else this.stored.play = this.base;
    return this.base;
  }

  /** What to persist under SPEED_KEY. */
  serialize(): string {
    return JSON.stringify(this.stored);
  }
}
