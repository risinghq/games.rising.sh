import { TICK_RATE } from "../../../sim/balance";
import type { ObjectiveEnv } from "./env";
import type { UplinkView } from "./uplinks";

const HINT_KEY = "battledrones.hint.uplinks";
const ISLAND_HINT_KEY = "battledrones.hint.islands";

/** One-time tip the first time a match has Uplinks (and the first time it has island ones). */
export class FirstHint {
  private done = false;

  constructor(
    private env: ObjectiveEnv,
    private uplinks: readonly UplinkView[],
  ) {}

  check(): void {
    const { world, opts } = this.env;
    const islands = this.uplinks.some((u) => u.l.infantryOnly);
    // at 0:45: after the opening's own tips, before the first relay usually falls and the first drop
    // (on an island map at 0:04: taking them is the whole opening)
    if (
      this.done ||
      opts.spectator ||
      this.uplinks.length === 0 ||
      world.tick < (islands ? 4 : 45) * TICK_RATE
    )
      return;
    this.done = true;
    if (!this.unseen(islands ? ISLAND_HINT_KEY : HINT_KEY)) return;
    if (islands) this.islandTip();
    else this.uplinkTip();
  }

  /** Has the player not seen this tip before? Marks it seen. */
  private unseen(key: string): boolean {
    try {
      if (localStorage.getItem(key)) return false;
      localStorage.setItem(key, "1");
      return true;
    } catch {
      return false;
    }
  }

  private islandTip(): void {
    const { world, opts } = this.env;
    const c = [...world.units.values()].find(
      (u) => u.faction === opts.player && u.kind === "condor",
    );
    opts.hint(
      "Island 📡 Uplinks: only troops can take them, and they pay while troops hold them. Tap your Condor, then tap an island.",
      c?.x,
      c?.y,
    );
  }

  private uplinkTip(): void {
    const { opts } = this.env;
    const home = this.env.home();
    const near = [...this.uplinks].sort(
      (a, b) =>
        Math.hypot(a.l.x - home.x, a.l.y - home.y) -
        Math.hypot(b.l.x - home.x, b.l.y - home.y),
    )[0]!;
    // (Uncharted: no pointing at one nobody has scouted)
    if (opts.charted && !opts.charted(near.l.x, near.l.y))
      return opts.hint(
        "Park units on a 📡 Uplink to take it: scrap, vision, ⚡ charge. Scout to find them.",
      );
    opts.hint(
      "Park units on a 📡 Uplink to take it: scrap, vision, ⚡ charge. Tap to look.",
      near.l.x,
      near.l.y,
    );
  }
}
