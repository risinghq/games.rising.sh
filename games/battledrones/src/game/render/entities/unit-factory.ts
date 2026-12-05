import * as THREE from "three";
import { UNITS } from "../../../sim/balance";
import { isInfantry, squadAlive } from "../../../sim/infantry";
import type { Unit } from "../../../sim/types";
import { RIDER_SCALE, SquadRig, type BotKind } from "../../three/infantry";
import { discMat } from "../../three/materials";
import {
  instance,
  unitDef,
  unitScale,
  type ModelInstance,
} from "../../three/models";
import { Ease } from "../../three/tween";
import { GoliathView, type GoliathHost } from "../goliath";
import { rampLip } from "./condor";
import type { Drop, Stage } from "./stage";
import type { UnitView } from "./views";

const tmp = new THREE.Vector3();
/** The Condor's ramp light on the ground (a soft disc). */
const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/** How a unit came into being this sync: dropped out of a Condor, or rolled out of a Gantry. */
export interface Arrivals {
  readonly dropped: ReadonlyMap<number, Drop>;
  readonly rolledOut: ReadonlyMap<number, number>;
}

/** Builds the view of a unit that has just appeared: a vehicle model, a robot squad rig or a Goliath rig. */
export class UnitFactory {
  constructor(
    private s: Stage,
    private host: GoliathHost,
    private arrivals: Arrivals,
    /** Is world tile position visible to the local player? */
    private visibleAt: (x: number, y: number) => boolean,
  ) {}

  create(u: Unit): UnitView {
    const v = isInfantry(u.kind)
      ? this.squad(u)
      : u.goliath
        ? this.goliath(u)
        : this.vehicle(u);
    this.s.views.set(u.id, v);
    return v;
  }

  private vehicle(u: Unit): UnitView {
    const stats = UNITS[u.kind];
    const m = instance(unitDef(u.kind, u.faction));
    m.body.rotation.order = "YXZ";
    this.s.group.add(m.root);
    const scale = unitScale(u.kind);
    m.root.scale.setScalar(scale);
    const v: UnitView = {
      kind: "unit",
      m,
      air: stats.domain === "air",
      hover: !!stats.hover,
      face: u.facing,
      aim: u.aim,
      recoil: 0,
      lastFired: u.firedTick,
      phase: (u.id * 1.37) % (Math.PI * 2),
      dustT: 0,
      gx: u.x,
      gy: u.y,
      bh: 0,
      pitch: 0,
      roll: 0,
      bank: 0,
      visible: true,
      variant: "normal",
      // units that arrive ranked (Last Stand waves) don't pop their chevrons
      rank: u.rank,
      chevronPop: 1,
      top: m.def.height * scale,
      scale,
      squad: null,
      condor: null,
      goliath: null,
      sx: u.x,
      sy: u.y,
    };
    if (m.ramp) this.addBay(v, scale);
    // units roll out of the factory with a quick pop-in
    if (this.s.world.tick > 1) {
      m.root.scale.setScalar(scale * 0.5);
      this.s.v.tweens.add({
        dur: 320,
        ease: Ease.backOut,
        update: (k) => m.root.scale.setScalar(scale * (0.5 + 0.5 * k)),
      });
    }
    return v;
  }

  /** A Condor's bay for its riders, and the light it spills on the ground. */
  private addBay(v: UnitView, scale: number): void {
    const m = v.m;
    const bay = new THREE.Group();
    bay.scale.setScalar(1 / scale);
    m.body.add(bay);
    const poolMat = discMat(0xffb04a, 0);
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.renderOrder = 3;
    pool.visible = false;
    m.root.add(pool);
    v.condor = {
      bay,
      riders: new Map(),
      ramp: 0,
      low: 0,
      washT: 0,
      hold: 0,
      pool,
      poolMat,
      lift: 0,
    };
  }

  /** A robot squad: its rig stands in for a model instance (root and body are the rig's root). */
  private squad(u: Unit): UnitView {
    const rig = new SquadRig(u.kind as BotKind, u.faction, u.id, squadAlive(u));
    rig.onImpact = (p, kind) => {
      if (!this.visibleAt(p.x, p.z)) return;
      const at = { x: p.x, y: p.z, h: p.y };
      if (kind === "fall") this.s.fx.robotDown(at);
      else this.s.fx.landing(at);
    };
    const def = unitDef(u.kind, u.faction);
    const m: ModelInstance = {
      root: rig.root,
      body: rig.root,
      turret: null,
      rotors: [],
      cargo: null,
      ramp: null,
      parts: {},
      def,
    };
    this.s.group.add(rig.root);
    const v: UnitView = {
      kind: "unit",
      m,
      air: false,
      hover: false,
      face: u.facing,
      aim: u.facing,
      recoil: 0,
      lastFired: u.firedTick,
      phase: 0,
      dustT: 0,
      gx: u.x,
      gy: u.y,
      bh: this.s.v.terrain.groundAt(u.x, u.y),
      pitch: 0,
      roll: 0,
      bank: 0,
      visible: true,
      variant: "normal",
      rank: u.rank,
      chevronPop: 1,
      top: def.height,
      scale: 1,
      squad: rig,
      condor: null,
      goliath: null,
      sx: u.x,
      sy: u.y,
    };
    rig.root.position.set(u.x, v.bh, u.y);
    rig.root.rotation.set(0, -u.facing, 0);
    const drop = this.arrivals.dropped.get(u.id);
    if (drop) this.jumpDown(rig, v, drop);
    else if (this.s.world.tick > 1) rig.popIn();
    return v;
  }

  /**
   * Out of a Condor: the robots jump down off its ramp (bailing out of a falling
   * one, from higher). Only a Condor on show has a ramp to jump from: one out of
   * sight is drawn where it was last seen, or never placed at all.
   */
  private jumpDown(rig: SquadRig, v: UnitView, drop: Drop): void {
    const c = this.s.views.get(drop.carrierId);
    const lip = c?.kind === "unit" && c.m.ramp && c.visible ? c : null;
    const from = lip
      ? rampLip(lip, tmp)
      : tmp.set(drop.x, v.bh + (drop.bailout ? 1.1 : 0.6), drop.y);
    rig.root.updateMatrixWorld(true);
    rig.dropFrom(
      rig.root.worldToLocal(from),
      drop.bailout ? 0.5 : 0.14,
      lip ? RIDER_SCALE : 1,
    );
  }

  /**
   * A Goliath: its posed rig stands in for a model instance. One that just
   * rolled out of a Gantry starts on the cradle and walks off it (no pop-in).
   */
  private goliath(u: Unit): UnitView {
    const gantryId = this.arrivals.rolledOut.get(u.id);
    const gantry =
      gantryId !== undefined ? this.s.views.get(gantryId) : undefined;
    const from =
      gantry?.kind === "building" && gantry.gantry
        ? gantry.gantry.cradle
        : null;
    const gv = new GoliathView(this.host, u, from);
    const def = unitDef(u.kind, u.faction);
    const m: ModelInstance = {
      root: gv.root,
      body: gv.rig.j.body,
      turret: null,
      rotors: [],
      cargo: null,
      ramp: null,
      parts: {},
      def,
    };
    this.s.group.add(gv.root);
    return {
      kind: "unit",
      m,
      air: false,
      hover: false,
      face: gv.face,
      aim: u.aim,
      recoil: 0,
      lastFired: u.firedTick,
      phase: 0,
      dustT: 0,
      gx: gv.gx,
      gy: gv.gy,
      bh: gv.bh,
      pitch: 0,
      roll: 0,
      bank: 0,
      visible: true,
      variant: "normal",
      rank: u.rank,
      chevronPop: 1,
      top: gv.top,
      scale: gv.root.scale.x,
      squad: null,
      condor: null,
      goliath: gv,
      sx: u.x,
      sy: u.y,
    };
  }
}
