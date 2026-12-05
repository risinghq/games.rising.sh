import * as THREE from "three";
import type { Faction, Unit, World } from "../../../sim/types";
import { buildingCenter, hqOf } from "../../../sim/world";
import { sfx, type SfxName } from "../../../core/audio";
import type { View } from "../../three/view";
import type { Fx } from "../fx";

export interface ObjectiveRendererOpts {
  player: Faction;
  spectator: boolean;
  /** Is the tile position visible to the local player (or fog off)? */
  visibleAt(x: number, y: number): boolean;
  /** May the local player see this unit (its tile in sight, and not a Sniper Team hidden in the woods)? */
  seesUnit(u: Unit): boolean;
  /** Volume for a sound at tile point (x, y). */
  earshot(x: number, y: number): number;
  /** Tap-to-jump warning toast, a plain toast, a minimap ping, a one-time tip. */
  alert(msg: string, x: number, y: number): void;
  notify(msg: string, tone?: "good" | "bad"): void;
  ping(x: number, y: number): void;
  hint(msg: string, x?: number, y?: number): void;
  /** Does the player have a loaded Condor selected (island relays then show where a tap drops its troops)? */
  dropReady?(): boolean;
  /** Has the local player scouted this tile? (Uncharted only: an unscouted Uplink stays off the minimap.) */
  charted?(x: number, y: number): boolean;
}

/** What the Uplink and crate views share: the scene, the world, the local player and the clock. */
export class ObjectiveEnv {
  readonly group = new THREE.Group();
  /** Milliseconds of rendered time. */
  time = 0;

  constructor(
    readonly v: View,
    readonly world: World,
    readonly fx: Fx,
    readonly opts: ObjectiveRendererOpts,
  ) {
    v.scene.add(this.group);
  }

  friendly(f: Faction): boolean {
    return f === this.opts.player;
  }

  /** World units spanned by `css` screen pixels at tile (x, y). */
  px(x: number, y: number, css: number): number {
    return css * this.v.rig.worldPerPx(x, y);
  }

  onScreen(x: number, y: number): boolean {
    return this.v.rig.onScreen(x, y);
  }

  sound(name: SfxName, x: number, y: number, vol = 1, floor = 0): void {
    sfx.play(name, Math.max(floor, vol * this.opts.earshot(x, y)));
  }

  /** The player's HQ (or the map centre): which of a drop's two crates is "ours". */
  home(): { x: number; y: number } {
    const hq = hqOf(this.world, this.opts.player);
    return hq
      ? buildingCenter(hq)
      : { x: this.world.width / 2, y: this.world.height / 2 };
  }
}
