// The season's juice: restock pops along the row, green skunk puffs, Rush floats, coins on RING UP, and the splash,
// raft, joey and runaway moments. Pops and wisps are queued on a timeline that advances once a frame.
import { rowZ } from "../../sim/layout.js";
import type { Kit, FxEvent } from "../types.js";
import { WATER } from "./constants.js";
import type { GoatView } from "./goat.js";

export function createSeasonFx(K: Kit, goat: GoatView, noteUturn: () => void) {
  const { fx } = K;
  const timeline: { t: number; fn: () => void }[] = []; // delayed fx (restock pops 40 ms apart, puff wisps)
  const later = (t: number, fn: () => void) => timeline.push({ t, fn });

  function handle(ev: FxEvent) {
    switch (ev.type) {
      case "patch/restock": {
        if (ev.by !== "farmer" && ev.by !== "bea") break;
        const z = rowZ(ev.row),
          n = Math.min(12, ev.n);
        for (let i = 0; i < n; i++)
          later(i * 0.04, () =>
            fx.pop(-8 + (i / Math.max(1, n - 1)) * 13, 0.35, z, 0xe6913f, 4),
          );
        break;
      }
      case "season/served": {
        if (ev.by !== "you") {
          fx.sparkle(-5, 1.2, -6.6, 3);
          break;
        }
        fx.float(`+$${Math.round(ev.amount)}`, -5, 1.9, -6.4, "good");
        fx.sparkle(-5, 1.3, -6.5, 5);
        break;
      }
      case "season/rush":
        fx.float(
          `Rush ×${ev.n}!`,
          -4.4,
          2.6,
          -6.6,
          ev.n >= 3 ? "good big" : "good",
        );
        break;
      case "season/walkoff":
        fx.float("Hmph.", ev.x, 1.8, ev.z, "bad");
        break;
      case "season/answer":
        if (ev.ok && ev.x != null && ev.z != null) fx.sparkle(ev.x, 1, ev.z, 6);
        break;
      case "season/puff":
        fx.pop(ev.x, 0.6, ev.z, 0x8fbf6a, 18);
        for (let i = 0; i < 10; i++)
          later(i * 0.12, () =>
            fx.dust(
              ev.x + Math.sin(i * 2.3) * 1.6,
              ev.z + Math.cos(i * 1.7) * 1.6,
              0x9cc17a,
            ),
          );
        break;
      case "season/goat":
        if (ev.state === "eat") fx.pop(ev.x, 0.3, ev.z, 0xe0843a, 5);
        if (ev.state === "dodge") goat.trick("hop");
        break;
      case "season/splash":
        fx.pop(ev.x, WATER + 0.1, ev.z, 0xe4f0ee, 10);
        fx.ripple(ev.x, ev.z, 0xcfe3e0, WATER + 0.03);
        break;
      case "season/raft":
        fx.sparkle(ev.x, 1, ev.z, 8);
        fx.float("Holding paws!", ev.x, 1.8, ev.z, "good");
        break;
      case "season/joey":
        if (ev.state === "found") {
          fx.sparkle(ev.x, 0.6, ev.z, 10);
          fx.float("Pip!", ev.x, 1.4, ev.z, "good big");
        }
        break;
      case "season/runaway":
        if (ev.state === "saved") fx.sparkle(ev.x, 0.5, ev.z, 8);
        if (ev.state === "splash") fx.spout(9.8, -0.8, -3.9);
        break;
      case "season/car":
        if (ev.kind === "uturn") noteUturn();
        break;
      case "season/lever":
        if (ev.id === "beach" && ev.on) fx.ripple(9.8, -2, 0xe9d18a);
        break;
    }
  }

  return {
    handle,
    update(dt: number) {
      for (let i = timeline.length - 1; i >= 0; i--) {
        const e = timeline[i];
        if (!e) continue;
        e.t -= dt;
        if (e.t <= 0) {
          e.fn();
          timeline.splice(i, 1);
        }
      }
    },
  };
}
