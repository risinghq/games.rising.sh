/** "Enemy aircraft detected": the first visible enemy combat aircraft, re-armed after a long absence. */
import { UNITS } from "../../sim/balance";
import { isVisible } from "../../sim/fog";
import { perSide, rivalsOf, sidesOf } from "../../sim/sides";
import type { Faction } from "../../sim/types";
import type { CalloutVoice } from "./voice";
import { CALLOUTS, SIDE } from "./voice";

export class AirCallouts {
  private seen: Record<Faction, number> = perSide(() => -Infinity);
  private armed: Record<Faction, boolean> = perSide(() => true);
  private lastScan = -Infinity;

  constructor(private v: CalloutVoice) {}

  /**
   * The awareness layer just warned of an inbound raid (awareness.ts): an
   * aircraft raid makes "Enemy aircraft detected" redundant for a while.
   */
  inbound(domain: "air" | "ground" | "mixed", t: number): void {
    const h = this.v.h;
    if (domain === "ground" || h.spectator) return;
    for (const f of rivalsOf(h.world, h.player)) {
      this.armed[f] = false;
      this.seen[f] = t;
    }
  }

  /** Scan at most every CALLOUTS.airScanS seconds. */
  poll(t: number): void {
    if (t - this.lastScan < CALLOUTS.airScanS) return;
    this.lastScan = t;
    this.scan(t);
  }

  private scan(t: number): void {
    const h = this.v.h;
    const w = h.world;
    const sides: readonly Faction[] = h.spectator
      ? sidesOf(w)
      : rivalsOf(w, h.player);
    for (const f of sides) {
      let spotted: { x: number; y: number } | null = null;
      for (const u of w.units.values()) {
        if (u.faction !== f) continue;
        const st = UNITS[u.kind];
        if (st.domain !== "air" || st.targets === "none") continue;
        if (
          !h.spectator &&
          !isVisible(w, h.player, Math.floor(u.x), Math.floor(u.y))
        )
          continue;
        spotted = { x: u.x, y: u.y };
        break;
      }
      if (spotted) {
        if (this.armed[f]) {
          this.armed[f] = false;
          const key = h.spectator ? `air-${f}` : "enemy-air";
          const text = h.spectator
            ? `${SIDE[f]} aircraft inbound`
            : "Enemy aircraft detected";
          this.v.say(
            {
              key,
              text,
              priority: h.spectator ? 2 : 1,
              tone: "bad",
              x: spotted.x,
              y: spotted.y,
              caption: true,
            },
            t,
          );
        }
        this.seen[f] = t;
      } else if (t - this.seen[f] > CALLOUTS.airRearmS) this.armed[f] = true;
    }
  }
}
