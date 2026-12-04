import * as THREE from "three";
import type { GoliathView } from "../goliath";
import type { SquadRig } from "../../three/infantry";
import { CONDOR_LOW, rampLip } from "./condor";
import type { Stage } from "./stage";
import type { UnitView, View3 } from "./views";

const tmp = new THREE.Vector3();

/** Units that left the field and are still on show: squads hopping aboard or toppling, Goliaths sinking away. */
export class Departures {
  /** Squads off the field: robots toppling (wiped out) or hopping aboard. */
  private leaving: { rig: SquadRig; alive: number }[] = [];
  /** Goliaths destroyed, still on show as they topple and sink away. */
  toppling: GoliathView[] = [];

  constructor(
    private s: Stage,
    /** Squads that climbed into a Condor since the last sync (unit → carrier). */
    private boarded: ReadonlyMap<number, number>
  ) {}

  /** A unit's view lost its unit. A seek back in a replay (`rewound`) just drops it: it isn't gone yet. */
  retire(id: number, v: UnitView, rewound: boolean): void {
    if (v.squad && v.visible) this.leave(id, v);
    else if (v.goliath && !rewound) {
      // a Goliath topples, slams down and sinks away before it goes
      v.goliath.startFall();
      this.toppling.push(v.goliath);
    } else {
      this.s.group.remove(v.m.root);
      this.release(v);
    }
  }

  /** Advance the departing squads and Goliaths, dropping each once it is done. */
  tick(dtMs: number): void {
    for (let i = this.leaving.length - 1; i >= 0; i--) {
      const l = this.leaving[i]!;
      l.rig.update({ dt: dtMs, speed: 0, aim: 0, pitch: 0, alive: l.alive });
      if (l.rig.done) {
        this.s.group.remove(l.rig.root);
        l.rig.dispose();
        this.leaving.splice(i, 1);
      }
    }
    for (let i = this.toppling.length - 1; i >= 0; i--) {
      const g = this.toppling[i]!;
      if (!g.updateFall(dtMs)) continue;
      this.s.group.remove(g.root);
      g.dispose();
      this.toppling.splice(i, 1);
    }
  }

  /**
   * Free a removed view's own GPU resources: a squad rig's bone texture, a
   * Condor's light-pool material and its riders' rigs. (Models share their
   * geometry and materials: nothing else is per view.)
   */
  release(v: View3): void {
    if (v.kind !== "unit") return;
    v.squad?.dispose();
    v.goliath?.dispose();
    if (v.condor) {
      v.condor.poolMat.dispose();
      for (const r of v.condor.riders.values()) r.rig.dispose();
      v.condor.riders.clear();
    }
  }

  clear(): void {
    for (const l of this.leaving) l.rig.dispose();
    for (const g of this.toppling) g.dispose();
    this.leaving = [];
    this.toppling = [];
  }

  /** A squad left the field: aboard a Condor (its robots hop up into the bay), or wiped out (the last fall). */
  private leave(id: number, v: UnitView): void {
    const rig = v.squad!;
    const carrierId = this.boarded.get(id) ?? this.carrierOf(id);
    const c = carrierId !== undefined ? this.s.views.get(carrierId) : undefined;
    if (c?.kind === "unit") {
      // (counted before they set off: robots hopping aboard aren't "standing", and must not fall)
      const alive = rig.bots.filter((b) => b.up).length;
      rig.root.updateMatrixWorld(true);
      // (a Condor out of sight isn't drawn where it is: they hop up to where it's hovering)
      const to = c.m.ramp && c.visible ? rampLip(c, tmp) : tmp.set(c.gx, this.s.v.terrain.groundAt(c.gx, c.gy) + CONDOR_LOW - 0.1, c.gy);
      rig.board(rig.root.worldToLocal(to));
      this.leaving.push({ rig, alive });
    } else {
      rig.fallAll();
      this.leaving.push({ rig, alive: 0 });
    }
  }

  /** The Condor carrying squad `id`, if any. */
  private carrierOf(id: number): number | undefined {
    for (const u of this.s.world.units.values()) if (u.passengers?.some((p) => p.id === id)) return u.id;
    return undefined;
  }
}
