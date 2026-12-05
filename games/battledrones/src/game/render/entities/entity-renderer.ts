import * as THREE from "three";
import { BUILDINGS } from "../../../sim/balance";
import type {
  Building,
  FxEvent,
  Unit,
  WeaponFx,
  World,
} from "../../../sim/types";
import { eliteUniform } from "../../three/materials";
import { type P3, type View } from "../../three/view";
import { Ease } from "../../three/tween";
import type { Fx } from "../fx";
import { type GoliathHost } from "../goliath";
import type { GroundGfx } from "../../three/ground-gfx";
import { FlashClock, JUICE } from "../../../core/juice";

import { BuildingViews } from "./building-views";
import { type CondorHost } from "./condor";
import { Departures } from "./departures";
import type { Drop, Stage } from "./stage";
import { UnitFactory } from "./unit-factory";
import { UnitMotion, type Lovers } from "./unit-motion";
import { type BuildingView, type UnitView, type View3 } from "./views";

const tmp = new THREE.Vector3();

/**
 * Units and buildings as 3D models: hulls that turn and tilt over the
 * terrain, turrets that track their targets and kick on recoil, rotors that
 * spin, aircraft that bank into turns and bob at altitude, buildings that
 * rise out of the ground when placed and smoke when hurt. Hits flash the
 * model white (warm for buildings), elites shimmer gold.
 *
 * Robot infantry squads are rigs of walking robots (three/infantry.ts): they
 * march, raise their weapons to fire, lose a robot (it topples in sparks)
 * each time the squad's HP crosses a step, and leave no wreck — the last
 * ones fall where they stood; robots step aside out of vehicles' hulls. The
 * Condor comes down and drops its ramp to load or drop squads, with its
 * riders seated in the open bay; they step off the ramp and climb aboard by it.
 *
 * A Goliath is a posed rig with a view of its own (render/goliath.ts): it
 * walks, anchors, fights and topples there, and its Condors climb over it to
 * carry it. A Gantry shows its Goliath taking shape. The enemy always sees
 * both, so they are drawn clear of the fog and never left as remembered ghosts.
 */
export class EntityRenderer {
  private views = new Map<number, View3>();
  private sold = new Set<number>();
  private time = 0;
  private flashes = new FlashClock();
  /** Ids synced this frame, and the chevron record ranked() hands out: reused, no per-frame garbage. */
  private seen = new Set<number>();
  private rankRec = { x: 0, y: 0, h: 0, rank: 0, pop: 1 };
  /** Squads that climbed into a Condor (unit → carrier) or were dropped out of one, since the last sync. */
  private boarded = new Map<number, number>();
  private dropped = new Map<number, Drop>();
  /** Condors with a squad coming aboard close by (they come down and open up). */
  private boarders = new Set<number>();
  private lovers: Lovers | null = null;
  /** The world tick at the last sync (a replay seek back rewinds it). */
  private lastTick = 0;
  /** Goliaths that just walked off a Gantry since the last sync (unit → its Gantry). */
  private rolledOut = new Map<number, number>();
  private host: GoliathHost;
  private buildings: BuildingViews;
  private factory: UnitFactory;
  private motion: UnitMotion;
  private departures: Departures;
  private snipeTurn = 0;
  /** Squads on show this frame, x, y pairs: the trees thin over them (reused). */
  private inWoods: number[] = [];
  readonly group = new THREE.Group();

  constructor(
    private v: View,
    private world: World,
    private fx: Fx,
    /** Is world tile position visible to the local player? */
    private visibleAt: (x: number, y: number) => boolean,
    /** Should this enemy building be drawn (seen now or remembered)? */
    buildingShown: (b: Building) => boolean,
    private isFriendly: (f: string) => boolean,
    /**
     * Should this enemy unit be drawn? Default: its tile is visible. (A Sniper
     * Team hidden in woods isn't, though its tile is: wire the sim's unitSeenBy.)
     */
    private unitShown: ((u: Unit) => boolean) | null = null,
  ) {
    v.scene.add(this.group);
    fx.squads = {
      shooters: (id, wfx) => this.shooters(id, wfx),
      fire: (id, i) => this.squadFire(id, i),
      diedAt: (x, y) => this.squadDiedAt(x, y),
    };
    const stage: Stage = { v, world, fx, group: this.group, views: this.views };
    this.host = {
      v,
      world,
      fx,
      group: this.group,
      unitPose: (id) => {
        const o = this.views.get(id);
        return o?.kind === "unit" ? o : null;
      },
    };
    const condors: CondorHost = {
      v,
      fx,
      isFriendly,
      traffic: {
        boarders: this.boarders,
        dropped: this.dropped,
        boarded: this.boarded,
      },
    };
    this.buildings = new BuildingViews(v, world, fx, this.group, this.host, {
      visibleAt,
      shown: buildingShown,
      isFriendly,
    });
    this.factory = new UnitFactory(
      stage,
      this.host,
      { dropped: this.dropped, rolledOut: this.rolledOut },
      visibleAt,
    );
    this.motion = new UnitMotion(stage, {
      isFriendly,
      visibleAt,
      condors,
      flashes: this.flashes,
      unitShown: () => this.unitShown,
      lovers: () => this.lovers,
    });
    this.departures = new Departures(stage, this.boarded);
    // (a Goliath's mortar shells leave its shoulder pods)
    fx.shellFrom = (id) => {
      const o = this.views.get(id);
      return o?.kind === "unit" && o.goliath && o.visible
        ? o.goliath.shellFrom()
        : null;
    };
  }

  markSold(id: number): void {
    this.sold.add(id);
  }

  // ------------------------------------------------------------- queries ---

  /** Rendered position of an entity: body (x, y, h) and ground (gx, gy). */
  pos(id: number): {
    x: number;
    y: number;
    h: number;
    gx: number;
    gy: number;
    top: number;
  } | null {
    const v = this.views.get(id);
    if (!v) return null;
    if (v.kind === "unit")
      return {
        x: v.gx,
        y: v.gy,
        h: v.bh,
        gx: v.gx,
        gy: v.gy,
        top: v.bh + v.top,
      };
    return {
      x: v.cx,
      y: v.cy,
      h: v.base + 0.4,
      gx: v.cx,
      gy: v.cy,
      top: v.base + v.top,
    };
  }

  /** Last rendered pose of a unit (wrecks start from it). */
  pose(id: number): {
    gx: number;
    gy: number;
    bh: number;
    face: number;
    aim: number;
    visible: boolean;
  } | null {
    const v = this.views.get(id);
    if (!v || v.kind !== "unit") return null;
    return {
      gx: v.gx,
      gy: v.gy,
      bh: v.bh,
      face: v.face,
      aim: v.aim,
      visible: v.visible,
    };
  }

  isShown(id: number): boolean {
    return this.views.get(id)?.visible ?? false;
  }

  /**
   * A building's health ratio while the player can see it; null while it is
   * only remembered (its look keeps the health last seen, but no live bar:
   * one that vanished when it died out of sight would give that away).
   */
  shownHp(id: number): number | null {
    const v = this.views.get(id);
    return v?.kind === "building" && v.visible && v.seen ? v.hp : null;
  }

  /**
   * Where a shot leaves the shooter's barrel; null if it isn't on show (out of
   * sight, or a Sniper Team hidden in the woods) — its model is where it was
   * last drawn, not where it is: the shot leaves the sim's position instead.
   */
  muzzle(id: number, fx?: WeaponFx): P3 | null {
    const v = this.views.get(id);
    if (!v || !v.visible) return null;
    // (a Goliath fires each weapon from its own guns: pods, eye, arm cannons, machine guns)
    if (v.kind === "unit" && v.goliath) return v.goliath.muzzle(fx ?? "mg");
    if (v.kind === "unit" && v.squad) {
      const up = v.squad.standing();
      if (!up.length) return null;
      v.squad.muzzle(up[0]!, tmp);
      return { x: tmp.x, y: tmp.z, h: tmp.y };
    }
    const m = v.m;
    m.root.updateMatrixWorld(true);
    tmp.set(...m.def.muzzle);
    if (m.turret) m.turret.localToWorld(tmp);
    else m.body.localToWorld(tmp);
    return { x: tmp.x, y: tmp.z, h: tmp.y };
  }

  /** Called when a shot fires: kick the recoil and snap aim toward it (a Goliath kicks the gun that fired `fx`). */
  fired(id: number, angle: number, fx?: WeaponFx): void {
    const v = this.views.get(id);
    if (!v) return;
    v.recoil = 1;
    if (v.kind === "unit" && v.goliath) {
      v.goliath.fired(fx ?? "mg");
      return;
    }
    if (v.kind === "unit" && v.m.turret) v.aim = angle;
    // (a squad's formation wheels round to its new facing in updateSquad: snapped, every robot would jump)
    else if (v.kind === "unit" && v.squad) return;
    else if (v.kind === "unit") v.face = v.aim = angle;
    else v.face = angle;
  }

  /**
   * A hit landed on a visible entity: units flash white, buildings a brief
   * warm glow. Throttled per entity so sustained fire flickers, not strobes.
   */
  hitFlash(id: number): void {
    const v = this.views.get(id);
    if (!v || !v.visible) return;
    // wall-clock timing: a flash still ends if the game is paused mid-blink
    const now = performance.now();
    if (v.kind === "unit") {
      this.flashes.hit(id, now);
      return;
    }
    // (a remembered building out of sight keeps its last-seen look)
    if (
      !v.seen ||
      !this.flashes.hit(
        id,
        now,
        JUICE.buildingFlashMs,
        JUICE.buildingFlashGapMs,
      )
    )
      return;
    v.warmUntil = now + JUICE.buildingFlashMs;
  }

  /**
   * Feed every sim fx event through here (before the views sync): squads
   * boarding and dropping out of Condors, Mastodons crushing robots.
   */
  onFx(ev: FxEvent): void {
    switch (ev.type) {
      case "embark":
        this.boarded.set(ev.unitId, ev.carrierId);
        if (this.visibleAt(ev.x, ev.y)) this.fx.wash(ev.x, ev.y, 2);
        break;
      case "disembark":
        for (const id of ev.unitIds)
          this.dropped.set(id, {
            carrierId: ev.carrierId,
            x: ev.x,
            y: ev.y,
            bailout: ev.bailout,
          });
        if (this.visibleAt(ev.x, ev.y))
          this.fx.wash(ev.x, ev.y, ev.bailout ? 2 : 5);
        break;
      case "crush":
        if (this.visibleAt(ev.x, ev.y)) this.fx.crush(ev.x, ev.y);
        break;
      case "goliathRollout": {
        this.rolledOut.set(ev.id, ev.buildingId);
        const b = this.views.get(ev.buildingId);
        if (b?.kind === "building") b.gantry?.rollout();
        break;
      }
      case "goliathMode":
      case "goliathWeapon":
      case "goliathLift": {
        const g = this.views.get(ev.id);
        if (g?.kind === "unit") g.goliath?.onFx(ev);
        break;
      }
    }
  }

  /**
   * Robot Love: Goliaths `ids` walk to meet at (x, y), eyes pink, hearts
   * rising (render/goliath.ts) — the sim has stopped at the draw, so their
   * views play it out on their own.
   */
  love(ids: readonly number[], x: number, y: number): void {
    this.lovers = { ids, x, y };
  }

  /**
   * Every Goliath's rings on the ground (render/goliath.ts GoliathView.marks):
   * `selected` units get a bold threat ring, and `friendly` says whose they are.
   */
  goliathMarks(g: GroundGfx, selected: ReadonlySet<number>): void {
    for (const u of this.world.units.values()) {
      if (!u.goliath) continue;
      const v = this.views.get(u.id);
      if (v?.kind === "unit" && v.goliath && v.visible)
        v.goliath.marks(g, u, selected.has(u.id), this.isFriendly(u.faction));
    }
  }

  /** Robots of squad `id` firing a volley: every one standing (a Sniper Team takes turns). */
  private shooters(id: number, wfx: WeaponFx): number[] | null {
    const v = this.views.get(id);
    if (!v || v.kind !== "unit" || !v.squad || !v.visible) return null;
    const up = v.squad.standing();
    if (!up.length) return null;
    return wfx === "snipe" ? [up[this.snipeTurn++ % up.length]!] : up;
  }

  private squadFire(id: number, i: number): P3 | null {
    const v = this.views.get(id);
    if (!v || v.kind !== "unit" || !v.squad) return null;
    const p = v.squad.fire(i, tmp);
    return p ? { x: p.x, y: p.z, h: p.y } : null;
  }

  /** A squad on show just left the field near (x, y) without boarding anything: it died there. */
  private squadDiedAt(x: number, y: number): boolean {
    for (const [id, v] of this.views)
      if (
        v.kind === "unit" &&
        v.squad &&
        v.visible &&
        !this.world.units.has(id) &&
        !this.boarded.has(id) &&
        Math.hypot(v.sx - x, v.sy - y) < 0.6
      )
        return true;
    return false;
  }

  /** Units with ranks, for the chevrons the overlay draws (one record, refilled per unit: read it before the next). */
  *ranked(): Generator<{
    x: number;
    y: number;
    h: number;
    rank: number;
    pop: number;
  }> {
    const r = this.rankRec;
    for (const v of this.views.values())
      if (v.kind === "unit" && v.visible && v.rank > 0) {
        r.x = v.gx;
        r.y = v.gy;
        r.h = v.bh + v.top;
        r.rank = v.rank;
        r.pop = v.chevronPop;
        yield r;
      }
  }

  // ------------------------------------------------------------- sync ---

  sync(
    alpha: number,
    prev: Map<number, { x: number; y: number }>,
    dtMs: number,
  ): void {
    const w = this.world;
    // (a replay seek back: what's gone just isn't there yet, and a love scene that hasn't happened is off)
    const rewound = w.tick < this.lastTick;
    this.lastTick = w.tick;
    if (this.lovers && w.winner !== "draw") this.lovers = null;
    this.time += dtMs;
    this.motion.beginFrame(this.time, alpha);
    eliteUniform.value = 0.1 + 0.06 * Math.sin(this.time / 260);
    const turnK = 1 - Math.pow(0.0005, dtMs / 1000); // fast but smooth turning
    this.findBoarders();
    this.seen.clear();
    this.syncUnits(prev, alpha, dtMs, turnK);
    this.syncBuildings(alpha, dtMs, turnK);
    this.retireMissing(rewound);
    this.thinWoodsOverSquads(dtMs);
    this.departures.tick(dtMs);
    this.boarded.clear();
    this.dropped.clear();
    this.rolledOut.clear();
  }

  /** Condors with squads walking up to board them come down to meet them. */
  private findBoarders(): void {
    this.boarders.clear();
    for (const u of this.world.units.values())
      if (u.order.type === "board") {
        const c = this.world.units.get(u.order.carrierId);
        if (c && Math.hypot(c.x - u.x, c.y - u.y) < 2.5)
          this.boarders.add(c.id);
      }
  }

  private syncUnits(
    prev: Map<number, { x: number; y: number }>,
    alpha: number,
    dtMs: number,
    turnK: number,
  ): void {
    for (const u of this.world.units.values()) {
      this.seen.add(u.id);
      const v =
        (this.views.get(u.id) as UnitView | undefined) ??
        this.factory.create(u);
      const p = prev.get(u.id) ?? u;
      this.motion.update(
        u,
        v,
        p.x + (u.x - p.x) * alpha,
        p.y + (u.y - p.y) * alpha,
        dtMs,
        turnK,
      );
    }
  }

  private syncBuildings(alpha: number, dtMs: number, turnK: number): void {
    for (const b of this.world.buildings.values()) {
      this.seen.add(b.id);
      let v = this.views.get(b.id) as BuildingView | undefined;
      if (!v) {
        v = this.buildings.create(b);
        this.views.set(b.id, v);
      }
      this.buildings.update(b, v, dtMs, turnK, alpha);
    }
  }

  /** Views whose entity is gone from the world: buildings crumble or pack up, units leave by their own way. */
  private retireMissing(rewound: boolean): void {
    for (const [id, v] of this.views) {
      if (this.seen.has(id)) continue;
      if (v.kind === "building") {
        if (this.remembered(id, v)) continue;
        this.retireBuilding(id, v);
      } else this.departures.retire(id, v, rewound);
      this.views.delete(id);
    }
  }

  /**
   * An enemy building destroyed out of sight stays standing, as remembered (the
   * minimap's memory too), until we see its footprint again — or the match is
   * decided. (Not one the enemy always sees, a Gantry: we see it die wherever
   * it stands.)
   */
  private remembered(id: number, v: BuildingView): boolean {
    return (
      v.visible &&
      !this.sold.has(id) &&
      !this.isFriendly(v.faction) &&
      !this.world.winner &&
      !BUILDINGS[v.bkind].alwaysVisible &&
      !this.buildings.footprintSeen(v)
    );
  }

  private retireBuilding(id: number, v: BuildingView): void {
    const root = v.m.root;
    if (!this.sold.has(id)) {
      if (v.visible) this.fx.rubble(v.cx, v.cy, v.size);
      this.group.remove(root);
      return;
    }
    // packed up: it sinks back into the ground
    const y0 = root.position.y;
    this.v.tweens.add({
      dur: 380,
      ease: Ease.quadIn,
      update: (k) => {
        root.position.y = y0 - k * v.top * 0.9;
        root.scale.setScalar(1 - k * 0.15);
      },
      done: () => this.group.remove(root),
    });
    for (let i = 0; i < 5; i++)
      this.fx.dust(
        v.cx + (Math.random() - 0.5) * v.size,
        v.cy + (Math.random() - 0.5) * v.size,
      );
  }

  /** The woods thin over squads on show (ours, and enemies we can see), so they aren't lost under the trees. */
  private thinWoodsOverSquads(dtMs: number): void {
    const pts = this.inWoods;
    let n = 0;
    for (const v of this.views.values())
      if (v.kind === "unit" && v.squad && v.visible) {
        pts[n * 2] = v.gx;
        pts[n * 2 + 1] = v.gy;
        n++;
      }
    const rig = this.v.rig;
    this.v.terrain.thinCanopy(
      pts,
      n,
      1 / Math.tan(rig.pitchFor(rig.zoom)),
      dtMs,
    );
  }
}
