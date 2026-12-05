import { BUILDINGS } from "../../../sim/balance";
import type { Building, World } from "../../../sim/types";
import { buildingDef, instance } from "../../three/models";
import { Ease } from "../../three/tween";
import type { P3, View } from "../../three/view";
import type { Fx } from "../fx";
import { GantryView, type GoliathHost } from "../goliath";
import type * as THREE from "three";
import { angleDelta } from "../../../core/ease";
import { roofOf } from "./roofs";
import { applyVariant, type BuildingView } from "./views";

/** A smoke puff's source point, refilled per puff (Fx reads it at once). */
const puffAt: P3 = { x: 0, y: 0, h: 0 };

/** What a building view needs to know of the match and the fog. */
export interface BuildingSight {
  /** Is world tile position visible to the local player? */
  visibleAt(x: number, y: number): boolean;
  /** Should this enemy building be drawn (seen now or remembered)? */
  shown(b: Building): boolean;
  isFriendly(faction: string): boolean;
}

/** Buildings as models: they rise out of the ground when placed, turn their turrets, smoke when hurt, and hold their last-seen look in the fog. */
export class BuildingViews {
  constructor(
    private readonly v: View,
    private readonly world: World,
    private readonly fx: Fx,
    private readonly group: THREE.Group,
    private readonly host: GoliathHost,
    private readonly sight: BuildingSight,
  ) {}

  create(b: Building): BuildingView {
    const size = BUILDINGS[b.kind].size;
    const cx = b.tx + size / 2;
    const cy = b.ty + size / 2;
    const t = this.v.terrain;
    let base = 0;
    for (const [dx, dy] of [
      [0, 0],
      [-0.4, -0.4],
      [0.4, -0.4],
      [-0.4, 0.4],
      [0.4, 0.4],
    ] as [number, number][])
      base = Math.max(base, t.heightAt(cx + dx * size, cy + dy * size));
    const m = instance(buildingDef(b.kind, b.faction));
    m.root.position.set(cx, base - 0.02, cy);
    this.group.add(m.root);
    const v: BuildingView = {
      kind: "building",
      m,
      bkind: b.kind,
      faction: b.faction,
      face: b.facing,
      recoil: 0,
      lastFired: b.firedTick,
      smokeT: 0,
      size,
      tx: b.tx,
      ty: b.ty,
      cx,
      cy,
      base,
      visible: true,
      seen: true,
      hp: b.hp / BUILDINGS[b.kind].hp,
      variant: "normal",
      warmUntil: 0,
      top: m.def.height,
      roof: roofOf(b.kind, m.def, size),
      gantry: null,
    };
    // (the Gantry, and the Goliath taking shape on it, are always in the enemy's sight)
    if (b.kind === "gantry")
      v.gantry = new GantryView(this.host, m, b, cx, cy, base);
    if (this.world.tick > 1) {
      // freshly placed: it rises from the ground in a puff of dust
      m.root.scale.set(1, 0.05, 1);
      this.v.tweens.add({
        dur: 480,
        ease: Ease.backOut,
        update: (k) =>
          m.root.scale.set(0.9 + 0.1 * k, Math.max(0.05, k), 0.9 + 0.1 * k),
      });
      for (let i = 0; i < 8; i++)
        this.fx.dust(
          cx + (Math.random() - 0.5) * size,
          cy + (Math.random() - 0.5) * size,
        );
    }
    return v;
  }

  /** Can the local player see any tile of a building's footprint (the sim's rule for seeing it)? */
  footprintSeen(v: BuildingView): boolean {
    for (let dy = 0; dy < v.size; dy++)
      for (let dx = 0; dx < v.size; dx++)
        if (this.sight.visibleAt(v.tx + dx + 0.5, v.ty + dy + 0.5)) return true;
    return false;
  }

  update(
    b: Building,
    v: BuildingView,
    dtMs: number,
    turnK: number,
    alpha: number,
  ): void {
    const friendly = this.sight.isFriendly(b.faction);
    const always = !!BUILDINGS[b.kind].alwaysVisible;
    const visible = friendly || always || this.sight.shown(b);
    v.visible = visible;
    v.m.root.visible = visible;
    if (!visible) return;
    // a remembered enemy building out of sight keeps the health it had when last seen (a Gantry is never out of sight)
    v.seen = friendly || always || this.footprintSeen(v);
    v.gantry?.update(b, dtMs, alpha, visible);
    if (v.seen) v.hp = b.hp / BUILDINGS[b.kind].hp;
    const ratio = v.hp;
    applyVariant(
      v,
      v.seen && performance.now() < v.warmUntil
        ? "warm"
        : ratio < 0.5
          ? "damaged"
          : "normal",
    );
    if (v.m.turret) {
      // out of sight it holds its last-seen pose: a radar that swept on (then froze as it died in
      // the fog) or a turret that kept tracking would show what the fog hides. (A shot we're shown
      // still swings it round and kicks it: fired().)
      if (v.seen) {
        if (b.kind === "radar") v.face += dtMs / 900; // radar sweeps continuously
        else v.face += angleDelta(v.face, b.facing) * turnK;
        if (b.firedTick !== v.lastFired) v.recoil = 1;
      }
      v.lastFired = b.firedTick;
      v.recoil = Math.max(0, v.recoil - dtMs / 160);
      const kick = v.recoil * 0.05;
      const mount = v.m.def.mount;
      v.m.turret.rotation.y = -v.face;
      v.m.turret.position.set(
        mount[0] - Math.sin(v.face) * kick,
        mount[1],
        mount[2] + Math.cos(v.face) * kick,
      );
    }
    // damage smoke and fire, rising off the roof (not while out of sight: the fog hides it)
    if (v.seen && ratio < 0.5) {
      v.smokeT -= dtMs;
      if (v.smokeT <= 0) {
        v.smokeT = ratio < 0.25 ? 110 : 260;
        const i = Math.floor(Math.random() * 9);
        puffAt.x =
          v.cx + (((i % 3) - 1) * v.size) / 4 + (Math.random() - 0.5) * 0.12;
        puffAt.y =
          v.cy +
          ((Math.floor(i / 3) - 1) * v.size) / 4 +
          (Math.random() - 0.5) * 0.12;
        puffAt.h = v.base - 0.02 + v.roof[i]!;
        this.fx.buildingSmoke(puffAt, ratio < 0.25, always);
      }
    }
  }
}
