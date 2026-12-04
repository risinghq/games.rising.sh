// The wrapper the app uses.
import type { OutEvent, State, Action } from '../types.js';
import { dispatch } from './actions.js';
import { advanceDays, advanceTicks, isBlocked, tickReal } from './clock.js';

// ------------------------------------------------------------ the wrapper the app uses
export type GameListener = (ev: OutEvent, game: Game) => void;

export class Game {
  s: State;
  queue: OutEvent[] = [];
  subs = new Map<string, GameListener[]>();
  constructor(s: State) { this.s = s; }
  _push(evs: OutEvent[]) { for (const e of evs) this.queue.push(e); return evs; }
  dispatch(a: Action) { const r = dispatch(this.s, a); this._push(r.events); return r; }
  tickReal(dt: number) { return this._push(tickReal(this.s, dt)); }
  advanceDays(n?: number) { return this._push(advanceDays(this.s, n)); }
  advanceTicks(n?: number) { return this._push(advanceTicks(this.s, n)); }
  // Hand out everything that happened since the last drain, calling on() subscribers in order.
  drain() {
    const evs = this.queue;
    this.queue = [];
    for (const ev of evs) for (const key of [ev.type, '*']) for (const fn of this.subs.get(key) || []) fn(ev, this);
    return evs;
  }
  on(type: string, fn: GameListener) {
    const list = this.subs.get(type);
    if (list) list.push(fn); else this.subs.set(type, [fn]);
    return () => this.subs.set(type, (this.subs.get(type) || []).filter((f) => f !== fn));
  }
  get blocked() { return isBlocked(this.s); }
}
