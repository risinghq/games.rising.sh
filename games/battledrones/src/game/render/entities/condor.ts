import * as THREE from "three";
import { squadAlive } from "../../../sim/infantry";
import type { Unit } from "../../../sim/types";
import { baySeats, SquadRig, type BotKind } from "../../three/infantry";
import type { View } from "../../three/view";
import type { Fx } from "../fx";
import type { CondorView, UnitView } from "./views";

const tmp = new THREE.Vector3();
/** An enemy Condor's bay, as we're shown it. */
const NO_RIDERS: readonly Unit[] = [];

/**
 * A Condor hovering to drop or pick up sits this high over the ground (it
 * flies at AIR_H): its belly clears the robots standing under it.
 */
export const CONDOR_LOW = 0.78;

/** What is going on around the Condors this sync: squads boarding, dropped or climbing in. */
export interface CondorTraffic {
  /** Condors with a squad coming aboard close by. */
  boarders: ReadonlySet<number>;
  /** Squads dropped out of a Condor since the last sync. */
  dropped: ReadonlyMap<number, { carrierId: number; bailout: boolean }>;
  /** Squads that climbed into a Condor since the last sync (unit → carrier). */
  boarded: ReadonlyMap<number, number>;
}

export interface CondorHost {
  v: View;
  fx: Fx;
  traffic: CondorTraffic;
  isFriendly: (faction: string) => boolean;
}

/** World point of a Condor's ramp lip (where squads step off and climb aboard), into `out`. */
export function rampLip(c: UnitView, out: THREE.Vector3): THREE.Vector3 {
  const r = c.m.ramp!;
  r.updateWorldMatrix(true, false);
  return r.localToWorld(out.set(...c.m.def.ramp!.tip));
}

/**
 * The Condor: down low with its ramp open while it hovers to drop its squads
 * or squads walk up to board it (downwash kicking up the dust, the bay's
 * light spilling out under the ramp), its riders sitting along the benches
 * in the bay — on their feet facing the ramp as it opens for a drop.
 */
export function updateCondor(
  host: CondorHost,
  u: Unit,
  v: UnitView,
  c: CondorView,
  gx: number,
  gy: number,
  dtMs: number,
  time: number,
): void {
  const k = dtMs / 1000;
  const o = u.order;
  let low = 0;
  let open = 0;
  if (o.type === "unload") {
    const d = Math.hypot(o.x - u.x, o.y - u.y);
    if (o.hover >= 0 || d < 1.4) low = 1;
    if (o.hover >= 0 || d < 0.7) open = 1;
  }
  if (host.traffic.boarders.has(u.id)) low = open = 1;
  for (const d of host.traffic.dropped.values())
    if (d.carrierId === u.id && !d.bailout) c.hold = 850;
  for (const carrier of host.traffic.boarded.values())
    if (carrier === u.id) c.hold = Math.max(c.hold, 500);
  if (c.hold > 0) {
    c.hold -= dtMs;
    low = open = 1;
  }
  c.low += (low - c.low) * (1 - Math.exp(-k * 2.2));
  c.ramp += (open - c.ramp) * (1 - Math.exp(-k * (open > c.ramp ? 3.5 : 2)));
  v.m.ramp!.rotation.x = c.ramp * v.m.def.ramp!.open;
  // the bay lights spill out of the open ramp onto the ground under it
  const glow = c.ramp * c.low;
  c.pool.visible = glow > 0.02 && v.visible;
  if (c.pool.visible) {
    const lip = rampLip(v, tmp);
    const s = v.scale;
    c.pool.position.set(
      (lip.x - gx) / s,
      (host.v.terrain.surfaceAt(lip.x, lip.z) + 0.04 - v.bh) / s,
      (lip.z - gy) / s,
    );
    c.pool.scale.setScalar(1.15 / s);
    c.poolMat.opacity = glow * (0.5 + 0.06 * Math.sin(time / 90));
  }
  // downwash: dust blown out in a ring under the fans
  if (c.low > 0.55 && dtMs > 0) {
    c.washT -= dtMs;
    if (c.washT <= 0) {
      c.washT = 70 + Math.random() * 50;
      const a = Math.random() * Math.PI * 2;
      host.fx.kick(gx + Math.cos(a) * 0.55, gy + Math.sin(a) * 0.55, 1);
      host.fx.kick(gx - Math.cos(a) * 0.55, gy - Math.sin(a) * 0.55, 1);
    }
  }
  // riders: a seated rig per squad aboard (a squad that just climbed in takes its seat as it lands).
  // Only in our own Condors (or watching with the fog off): the enemy's passengers are hidden, its bay
  // shows empty — what, and how many, it carries is for us to find out the hard way.
  const ps = (host.isFriendly(u.faction) && u.passengers) || NO_RIDERS;
  for (const [id, r] of c.riders)
    if (!ps.some((p) => p.id === id)) {
      c.bay.remove(r.rig.root);
      r.rig.dispose();
      c.riders.delete(id);
    }
  ps.forEach((p, side) => {
    let r = c.riders.get(p.id);
    if (!r || r.side !== side) {
      if (r) {
        c.bay.remove(r.rig.root);
        r.rig.dispose();
      }
      const rig = new SquadRig(
        p.kind as BotKind,
        p.faction,
        p.id,
        squadAlive(p),
      );
      rig.seat(baySeats(p.kind as BotKind, side, v.scale));
      if (host.traffic.boarded.has(p.id)) rig.popIn(300);
      c.bay.add(rig.root);
      r = { rig, side };
      c.riders.set(p.id, r);
    }
    // (on their feet, facing the ramp, as it opens to drop them)
    r.rig.update({
      dt: dtMs,
      speed: 0,
      aim: 0,
      pitch: 0,
      alive: squadAlive(p),
      ready: o.type === "unload" ? c.ramp : 0,
    });
  });
}
