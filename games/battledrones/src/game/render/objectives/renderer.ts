import type { FxEvent, World } from "../../../sim/types";
import type { View } from "../../three/view";
import type { Fx } from "../fx";
import { CrateViews } from "./crates";
import { ObjectiveEnv, type ObjectiveRendererOpts } from "./env";
import { FirstHint } from "./hint";
import { drawMinimap } from "./minimap";
import { UplinkViews } from "./uplinks";

/**
 * How the map objectives look and sound: the Uplink relays (a neutral
 * platform whose dish turns for whoever holds it, a team-coloured capture
 * ring and bar that read through the fog), supply crates (a gold light
 * pillar the moment one is announced, a striped parachute bringing it down
 * out of the sky, a glinting crate with a burn-out timer) and the claim pop.
 * Also the announcer lines, warnings and the minimap marks for both.
 */
export class ObjectiveRenderer {
  private env: ObjectiveEnv;
  private uplinks: UplinkViews;
  private crates: CrateViews;
  private hint: FirstHint;

  constructor(v: View, world: World, fx: Fx, opts: ObjectiveRendererOpts) {
    this.env = new ObjectiveEnv(v, world, fx, opts);
    this.uplinks = new UplinkViews(this.env);
    this.crates = new CrateViews(this.env);
    this.hint = new FirstHint(this.env, this.uplinks.views);
  }

  onFx(ev: FxEvent): void {
    switch (ev.type) {
      case "uplinkFlip":
        return this.uplinks.flipped(ev);
      case "uplinkContest":
        return this.uplinks.contested(ev);
      case "crateIncoming":
        return this.crates.incoming(ev);
      case "crateLanded":
        return this.crates.landed(ev.id);
      case "crateClaimed":
        return this.crates.claimed(ev);
      case "crateExpired":
        return this.crates.expired(ev);
    }
  }

  /** The world was put back to a saved copy, or stepped ahead unseen (a replay's seek). */
  resync(): void {
    this.uplinks.resync();
    this.crates.resync();
  }

  sync(dtMs: number, alpha: number): void {
    this.env.time += dtMs;
    this.uplinks.draw(dtMs / 1000);
    this.crates.draw(alpha);
    this.hint.check();
  }

  minimap(ctx: CanvasRenderingContext2D, k: number): void {
    drawMinimap(this.env, ctx, k);
  }

  destroy(): void {
    this.crates.destroy();
    this.env.v.scene.remove(this.env.group);
  }
}
