import { ECONOMY, TICK_RATE, UNITS } from "../../../sim/balance";
import { isInfantry, squadAlive } from "../../../sim/infantry";
import { liftedBy } from "../../../sim/lift";
import type { Unit } from "../../../sim/types";
import type { Footprint } from "../../three/infantry";
import { CRAWLER_LEGS } from "../../three/model-kit";
import { Ease } from "../../three/tween";
import { AIR_H, HOVER_H } from "../../three/view";
import type { Variant } from "../../three/materials";
import { CARRY_CLEAR } from "../goliath";
import type { FlashClock } from "../../../core/juice";
import { angleDelta } from "../../../core/ease";
import { CONDOR_LOW, updateCondor, type CondorHost } from "./condor";
import { walkCrawler } from "./gait";
import { hullHalf } from "./hulls";
import type { Stage } from "./stage";
import { applyVariant, type UnitView } from "./views";

/** Robot Love: the two Goliaths in love and where they meet (they walk to meet once their views are up). */
export interface Lovers {
  ids: readonly number[];
  x: number;
  y: number;
}

/** What the motion of units depends on, owned by the renderer. */
export interface MotionHost {
  isFriendly: (faction: string) => boolean;
  /** Is world tile position visible to the local player? */
  visibleAt: (x: number, y: number) => boolean;
  /** Should this enemy unit be drawn instead of the tile check? null: use the tile check. */
  unitShown: () => ((u: Unit) => boolean) | null;
  lovers: () => Lovers | null;
  flashes: FlashClock;
  condors: CondorHost;
}

/** Moves each unit's view to where its unit is: ground vehicles, aircraft, robot squads and Goliaths. */
export class UnitMotion {
  /** The renderer's clock (ms) and this frame's fraction of a tick (sim timers run at world.tick - 1 + alpha). */
  private time = 0;
  private alpha = 1;
  /** Vehicle footprints near the squad being updated (reused). */
  private avoid: Footprint[] = [];
  private groundFn = (x: number, z: number) => this.s.v.terrain.groundAt(x, z);

  constructor(
    private s: Stage,
    private host: MotionHost,
  ) {}

  beginFrame(time: number, alpha: number): void {
    this.time = time;
    this.alpha = alpha;
  }

  /** Move `v` toward unit `u`, now at the interpolated tile position (gx, gy). */
  update(
    u: Unit,
    v: UnitView,
    gx: number,
    gy: number,
    dtMs: number,
    turnK: number,
  ): void {
    const shown = this.host.unitShown();
    v.visible =
      this.host.isFriendly(u.faction) ||
      (shown ? shown(u) : this.host.visibleAt(u.x, u.y));
    v.m.root.visible = v.visible;
    v.sx = u.x;
    v.sy = u.y;
    if (v.squad) this.updateSquad(u, v, gx, gy, dtMs, turnK);
    else if (v.goliath)
      this.updateGoliath(u, v, v.goliath, gx, gy, dtMs, turnK);
    else this.updateVehicle(u, v, gx, gy, dtMs, turnK);
  }

  /** The look a unit takes this frame: white on a hit, gold when elite. */
  private variantOf(u: Unit): Variant {
    if (this.host.flashes.active(u.id, performance.now())) return "flash";
    return u.rank >= 3 ? "elite" : "normal";
  }

  private updateGoliath(
    u: Unit,
    v: UnitView,
    g: NonNullable<UnitView["goliath"]>,
    gx: number,
    gy: number,
    dtMs: number,
    turnK: number,
  ): void {
    this.fallInLove(u, g);
    if (v.visible) applyVariant(v, this.variantOf(u));
    g.update(u, gx, gy, dtMs, turnK, this.alpha, v.visible);
    v.gx = g.gx;
    v.gy = g.gy;
    v.bh = g.bh;
    v.face = g.face;
    this.promote(u, v);
  }

  /** Goliath `g` walks to meet its beloved while a love scene is on, and stops when it ends. */
  private fallInLove(u: Unit, g: NonNullable<UnitView["goliath"]>): void {
    const love = this.host.lovers();
    if (!love && g.inLove) g.endLove();
    if (love && !g.inLove && love.ids.includes(u.id)) {
      const other = this.s.world.units.get(
        love.ids.find((id) => id !== u.id) ?? -1,
      );
      if (other) g.love(love.x, love.y, other.x, other.y);
    }
  }

  private updateVehicle(
    u: Unit,
    v: UnitView,
    gx: number,
    gy: number,
    dtMs: number,
    turnK: number,
  ): void {
    const moved = Math.hypot(gx - v.gx, gy - v.gy);
    v.gx = gx;
    v.gy = gy;
    if (!v.visible) return;
    applyVariant(v, this.variantOf(u));

    const prevFace = v.face;
    this.turn(u, v, dtMs, turnK);
    const sk = 1 - Math.pow(0.002, dtMs / 1000);
    if (v.air) this.flyAt(u, v, gx, gy, moved, prevFace, dtMs, sk);
    else this.driveAt(v, gx, gy, moved, prevFace, dtMs, sk);
    v.m.root.position.set(gx, v.bh, gy);

    this.moveParts(u, v, dtMs);
    if (v.condor)
      updateCondor(this.host.condors, u, v, v.condor, gx, gy, dtMs, this.time);
    this.promote(u, v);
    this.kickDust(v, gx, gy, moved, dtMs);
  }

  /** Turn the hull toward the unit's facing, track the turret to its target, and settle the recoil. */
  private turn(u: Unit, v: UnitView, dtMs: number, turnK: number): void {
    v.face += angleDelta(v.face, u.facing) * turnK;
    if (UNITS[u.kind].turret) {
      // turrets track their target, then settle back over the hull
      const aimTarget = this.s.world.tick - u.firedTick > 25 ? u.facing : u.aim;
      v.aim += angleDelta(v.aim, aimTarget) * turnK * 0.7;
    } else {
      v.aim = v.face; // the sim turns the whole body to shoot
    }
    if (u.firedTick !== v.lastFired) {
      v.lastFired = u.firedTick;
      v.recoil = 1;
    }
    v.recoil = Math.max(0, v.recoil - dtMs / 160);
  }

  /** An aircraft: bobs at altitude, banks into turns and noses down when moving fast. */
  private flyAt(
    u: Unit,
    v: UnitView,
    gx: number,
    gy: number,
    moved: number,
    prevFace: number,
    dtMs: number,
    sk: number,
  ): void {
    const bob = Math.sin(this.time / 380 + v.phase) * 0.06;
    const g = this.s.v.terrain.surfaceAt(gx, gy);
    v.bh = g * 0.3 + AIR_H + bob;
    // a Condor dropping or picking up squads comes down low over the ground; carrying a Goliath, it climbs over it
    if (v.condor) {
      v.bh += (g + CONDOR_LOW - (g * 0.3 + AIR_H)) * v.condor.low;
      v.condor.lift +=
        (this.carryHeight(u, g * 0.3 + AIR_H) - v.condor.lift) *
        (1 - Math.exp(-(dtMs / 1000) * 1.8));
      v.bh += v.condor.lift;
    }
    const turnRate =
      dtMs > 0 ? angleDelta(prevFace, v.face) / (dtMs / 1000) : 0;
    v.bank += (Math.max(-0.6, Math.min(0.6, -turnRate * 0.35)) - v.bank) * sk;
    const speed = dtMs > 0 ? moved / (dtMs / 1000) : 0;
    v.pitch += (Math.max(-0.25, -speed * 0.05) - v.pitch) * sk;
    v.m.body.rotation.set(v.pitch, -v.face, v.bank);
  }

  /** A ground vehicle: its hull rests on four probes of the terrain (pitch and roll), hovers ride above it. */
  private driveAt(
    v: UnitView,
    gx: number,
    gy: number,
    moved: number,
    prevFace: number,
    dtMs: number,
    sk: number,
  ): void {
    const t = this.s.v.terrain;
    const f = v.face;
    const fx = Math.sin(f);
    const fz = -Math.cos(f);
    const hover = v.hover;
    const at = (x: number, y: number) => t.groundAt(x, y, hover);
    const L = 0.3;
    const hF = at(gx + fx * L, gy + fz * L);
    const hB = at(gx - fx * L, gy - fz * L);
    const hR = at(gx - fz * 0.22, gy + fx * 0.22);
    const hL = at(gx + fz * 0.22, gy - fx * 0.22);
    v.pitch += (Math.atan2(hF - hB, L * 2) - v.pitch) * sk;
    v.roll += (Math.atan2(hR - hL, 0.44) - v.roll) * sk;
    const base = (hF + hB + hR + hL) / 4;
    v.bh = hover
      ? base + HOVER_H + Math.sin(this.time / 300 + v.phase) * 0.02
      : base;
    v.m.body.rotation.set(v.pitch, -v.face, v.roll);
    if (v.m.parts[CRAWLER_LEGS[0]!.name])
      walkCrawler(v, moved, angleDelta(prevFace, v.face), dtMs);
  }

  /** The turret's aim and recoil kick, spinning rotors, and a Harvester's visible cargo. */
  private moveParts(u: Unit, v: UnitView, dtMs: number): void {
    if (v.m.turret) {
      const rel = v.aim - v.face;
      v.m.turret.rotation.y = -rel;
      const kick = v.recoil * (u.kind === "mastodon" ? 0.08 : 0.05);
      const mount = v.m.def.mount;
      v.m.turret.position.set(
        mount[0] + Math.sin(-rel) * kick,
        mount[1],
        mount[2] + Math.cos(-rel) * kick,
      );
    }
    for (const r of v.m.rotors)
      r.obj.rotation[r.axis] += (r.speed * dtMs) / 1000;
    if (v.m.cargo)
      v.m.cargo.visible =
        u.kind === "harvester" && u.cargo >= ECONOMY.harvesterCapacity / 2;
  }

  /** Ground vehicles kick up dust when moving; hover tanks stir a faint spray over water. */
  private kickDust(
    v: UnitView,
    gx: number,
    gy: number,
    moved: number,
    dtMs: number,
  ): void {
    if (!v.air && !v.hover && moved > 0.006) {
      v.dustT -= dtMs;
      if (v.dustT <= 0) {
        v.dustT = 90 + Math.random() * 80;
        this.s.fx.dust(
          gx - Math.sin(v.face) * 0.25,
          gy + Math.cos(v.face) * 0.25,
        );
      }
    }
    if (
      v.hover &&
      moved > 0.006 &&
      this.s.v.terrain.heightAt(gx, gy) < -0.1 &&
      Math.random() < 0.3
    )
      this.s.fx.dust(gx, gy);
  }

  /** Veterancy: a promotion pops the new chevron in. */
  private promote(u: Unit, v: UnitView): void {
    if (u.rank > v.rank) {
      v.rank = u.rank;
      v.chevronPop = 0;
      this.s.v.tweens.add({
        dur: 450,
        ease: Ease.backOut,
        update: (k) => (v.chevronPop = k),
      });
    }
    v.rank = u.rank;
  }

  /**
   * How far above its flying height a Condor on a lift climbs: to clear the
   * top of the Goliath it carries (or is closing in to hook onto), 0 for any
   * other Condor.
   */
  private carryHeight(c: Unit, flying: number): number {
    const g = c.order.type === "lift" ? liftedBy(this.s.world, c) : null;
    if (!g?.goliath?.lift) return 0;
    const gv = this.s.views.get(g.id);
    if (gv?.kind !== "unit" || !gv.goliath) return 0;
    if (
      g.goliath.lift.phase !== "carrying" &&
      Math.hypot(c.x - g.x, c.y - g.y) > 2.2
    )
      return 0;
    return Math.max(0, gv.goliath.bh + gv.goliath.top + CARRY_CLEAR - flying);
  }

  /** A squad: it turns and marches (cadence from its ground speed), raises its weapons while fighting. */
  private updateSquad(
    u: Unit,
    v: UnitView,
    gx: number,
    gy: number,
    dtMs: number,
    turnK: number,
  ): void {
    const rig = v.squad!;
    const moved = Math.hypot(gx - v.gx, gy - v.gy);
    v.gx = gx;
    v.gy = gy;
    if (!v.visible) {
      // out of sight its animations don't wait for us: first seen, it's simply standing there, as it is now
      // (and with no sparks: a Sniper Team hidden in woods in our sight must not give itself away)
      v.face = v.aim = u.facing;
      v.bh = this.s.v.terrain.groundAt(gx, gy);
      rig.root.position.set(gx, v.bh, gy);
      rig.root.rotation.set(0, -v.face, 0);
      rig.settle(squadAlive(u));
      return;
    }
    applyVariant(v, this.variantOf(u));
    const prevFace = v.face;
    v.face += angleDelta(v.face, u.facing) * turnK;
    v.aim = v.face;
    // (wheeling round on the spot is footwork too)
    const sec = dtMs / 1000;
    const speed =
      sec > 0
        ? moved / sec + (Math.abs(angleDelta(prevFace, v.face)) / sec) * 0.12
        : 0;
    v.bh = this.s.v.terrain.groundAt(gx, gy);
    rig.root.position.set(gx, v.bh, gy);
    rig.root.rotation.set(0, -v.face, 0);
    const fighting = this.isFighting(u);
    rig.update({
      dt: dtMs,
      speed,
      aim: fighting ? 1 : 0,
      pitch: fighting ? this.riflePitch(u) : 0,
      alive: squadAlive(u),
      ground: this.groundFn,
      avoid: this.hullsNear(u, gx, gy),
    });
    this.promote(u, v);
  }

  /** Weapons up while a squad is fighting: it shot within an interval or so. */
  private isFighting(u: Unit): boolean {
    return (
      this.s.world.tick - u.firedTick <=
      ((UNITS[u.kind].shotInterval ?? 1) + 0.8) * TICK_RATE
    );
  }

  /** Rifles point up at the aircraft a squad is shooting at. */
  private riflePitch(u: Unit): number {
    const tid = u.order.type === "attack" ? u.order.targetId : u.autoTargetId;
    const tg = tid !== null ? this.s.world.units.get(tid) : undefined;
    if (!tg || UNITS[tg.kind].domain !== "air") return 0;
    return Math.min(
      0.9,
      Math.atan2(
        AIR_H - 0.2,
        Math.max(0.6, Math.hypot(tg.x - u.x, tg.y - u.y)),
      ),
    );
  }

  /** Vehicles rolling through (or parked on) the squad at (gx, gy): its robots step out of their hulls. */
  private hullsNear(u: Unit, gx: number, gy: number): Footprint[] {
    const avoid = this.avoid;
    avoid.length = 0;
    for (const o of this.s.world.units.values()) {
      if (o === u || isInfantry(o.kind) || UNITS[o.kind].domain === "air")
        continue;
      const ov = this.s.views.get(o.id);
      const ox = ov?.kind === "unit" ? ov.gx : o.x;
      const oy = ov?.kind === "unit" ? ov.gy : o.y;
      const [hl, hw] = hullHalf(o.kind);
      // (a Goliath's feet reach further than a tank's hull)
      const near = Math.max(1.6, Math.max(hl, hw) + 0.4);
      if (Math.abs(ox - gx) > near || Math.abs(oy - gy) > near) continue;
      const face = ov?.kind === "unit" ? ov.face : o.facing;
      avoid.push({
        x: ox,
        z: oy,
        fx: Math.sin(face),
        fz: -Math.cos(face),
        hl,
        hw,
      });
    }
    return avoid;
  }
}
