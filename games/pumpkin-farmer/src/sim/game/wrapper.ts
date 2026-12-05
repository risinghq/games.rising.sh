// fallow-ignore-file unused-class-member
// The wrapper the app uses: a State plus the queue of events the app has not seen yet.
import type { OutEvent, State, Action } from "../types.js";
import { dispatch } from "./actions.js";
import { advanceDays, advanceTicks, tickReal } from "./clock.js";

export class Game {
  s: State;
  queue: OutEvent[] = [];
  constructor(s: State) {
    this.s = s;
  }
  private push(evs: OutEvent[]) {
    for (const e of evs) this.queue.push(e);
    return evs;
  }
  dispatch(a: Action) {
    const r = dispatch(this.s, a);
    this.push(r.events);
    return r;
  }
  tickReal(dt: number) {
    return this.push(tickReal(this.s, dt));
  }
  advanceDays(n?: number) {
    return this.push(advanceDays(this.s, n));
  }
  advanceTicks(n?: number) {
    return this.push(advanceTicks(this.s, n));
  }
  // Hand out everything that happened since the last drain.
  drain() {
    const evs = this.queue;
    this.queue = [];
    return evs;
  }
}
