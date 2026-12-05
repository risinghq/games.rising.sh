import { BUILDINGS, UNITS } from "../sim/balance";
import type { FxEvent, World } from "../sim/types";
import { buildingCenter } from "../sim/world";
import type { Hud } from "../ui/hud";
import { sfx } from "../core/audio";
import { PLAYER } from "../core/controller";
import type { Awareness } from "./awareness-view";
import type { EntityRenderer } from "./render/entities";
import type { Fx } from "./render/fx";
import type { CameraRig } from "./three/camera";
import type { Terrain3D } from "./three/terrain";
import { AIR_H, type P3 } from "./three/view";
import { voices, type VoiceHooks } from "../core/voices";
import type { Vision } from "./vision";

/** Seconds between two "under attack" alerts. */
const ALERT_GAP = 12;

export interface FxViewDeps {
  world: World;
  vision: Vision;
  fx: Fx;
  entities: EntityRenderer;
  terrain: Terrain3D;
  rig: CameraRig;
  spectator: boolean;
  simSeconds(): number;
  /** Created after the view, so asked for lazily. */
  hud(): Hud;
  aware(): Awareness;
  voiceHooks(): VoiceHooks;
}

/**
 * What the player sees and hears of the sim's events: shots, blasts, heals,
 * completions, sales, hits and promotions, each shown only where the fog lets
 * the local player see it.
 */
export class FxView {
  private lastAlert = -1e9;

  constructor(private readonly d: FxViewDeps) {}

  /** Something else (a calldown) just raised an alert: no "Units under attack!" line right after it. */
  noteAlert(): void {
    this.lastAlert = this.d.simSeconds();
  }

  play(ev: FxEvent): void {
    switch (ev.type) {
      case "shot":
        return this.shot(ev);
      case "explosion":
        return this.explosion(ev);
      case "heal":
        return this.heal(ev);
      case "built":
        return this.built(ev);
      case "sold":
        this.d.entities.markSold(ev.id);
        sfx.play("sell");
        return;
      case "hit":
        return this.hit(ev);
      case "rankUp":
        return this.rankUp(ev);
    }
  }

  /** A point at height `lift` above the ground (or at flying height). */
  private at(x: number, y: number, air: boolean, lift = 0.25): P3 {
    const g = this.d.terrain.surfaceAt(x, y);
    return { x, y, h: air ? g * 0.3 + AIR_H : g + lift };
  }

  private shot(ev: Extract<FxEvent, { type: "shot" }>): void {
    const { world, vision, entities, fx } = this.d;
    const src =
      world.units.get(ev.sourceId) ?? world.buildings.get(ev.sourceId);
    // (a Goliath is always seen: its guns flash even in the fog)
    const always = !!src && "goliath" in src && !!src.goliath;
    if (
      !always &&
      !vision.tileVisible(ev.x, ev.y) &&
      !vision.tileVisible(ev.tx, ev.ty)
    )
      return;
    const faction = src?.faction ?? PLAYER;
    entities.fired(
      ev.sourceId,
      Math.atan2(ev.tx - ev.x, -(ev.ty - ev.y)),
      ev.fx,
    );
    const from =
      entities.muzzle(ev.sourceId, ev.fx) ?? this.at(ev.x, ev.y, ev.fromAir);
    const jitter = () => (Math.random() - 0.5) * 0.22;
    const to = this.at(ev.tx + jitter(), ev.ty + jitter(), ev.air, 0.22);
    fx.shot(ev, from, to, faction);
  }

  private explosion(ev: Extract<FxEvent, { type: "explosion" }>): void {
    const { vision, entities, fx } = this.d;
    // a Goliath's death: no hull fireball, its reactor goes and it topples (render/goliath.ts), seen through any fog
    const goliath = ev.kind === "unit" ? this.goliathDeathAt(ev.x, ev.y) : null;
    if (goliath) {
      const p = entities.pos(goliath);
      fx.goliathBlast(
        p
          ? { x: p.x, y: p.y, h: p.h + p.top * 0.6 }
          : this.at(ev.x, ev.y, false, 1.6),
      );
      return;
    }
    const shown =
      ev.kind === "building"
        ? vision.buildingBlastShown(ev.x, ev.y, ev.size)
        : vision.tileVisible(ev.x, ev.y);
    if (shown)
      fx.explosion(
        ev,
        this.at(ev.x, ev.y, ev.air, ev.kind === "building" ? 0.4 : 0.2),
      );
  }

  /** The Goliath that died at (x, y) this tick, if the unit blast there is a Goliath's (its death event says so). */
  private goliathDeathAt(x: number, y: number): number | null {
    for (const e of this.d.world.fx)
      if (
        e.type === "death" &&
        e.unitKind === "goliath" &&
        e.x === x &&
        e.y === y
      )
        return e.id;
    return null;
  }

  private heal(ev: Extract<FxEvent, { type: "heal" }>): void {
    const { world, vision, entities, fx } = this.d;
    if (!vision.tileVisible(ev.x, ev.y)) return;
    // (no beam into the fog, or onto a Sniper Team hidden in the woods: it would mark the spot)
    const target = world.units.get(ev.targetId);
    if (
      target ? !vision.unitVisible(target) : !vision.tileVisible(ev.tx, ev.ty)
    )
      return;
    const from = entities.pos(ev.sourceId);
    const to = entities.pos(ev.targetId);
    if (from && to)
      fx.heal(
        { x: from.x, y: from.y, h: from.h - 0.05 },
        { x: to.x, y: to.y, h: (to.h + to.top) / 2 },
      );
  }

  private built(ev: Extract<FxEvent, { type: "built" }>): void {
    if (ev.faction !== PLAYER || this.d.spectator) return;
    const { world, fx } = this.d;
    const b = world.buildings.get(ev.id);
    const u = world.units.get(ev.id);
    if (b) {
      sfx.play("build");
      const c = buildingCenter(b);
      fx.pulse(c.x, c.y, 0x7ef29b, BUILDINGS[b.kind].size);
    } else if (u) {
      if (!voices.active) sfx.play("ready", 0.5); // else the unit reports in (voices.ts)
      fx.pulse(u.x, u.y, 0x7ec1ff, 0.8);
    }
  }

  private hit(ev: Extract<FxEvent, { type: "hit" }>): void {
    if (ev.faction !== PLAYER || this.d.spectator) return;
    const hud = this.d.hud();
    if (
      this.d.simSeconds() - this.lastAlert > ALERT_GAP &&
      !this.d.rig.onScreen(ev.x, ev.y)
    ) {
      this.lastAlert = this.d.simSeconds();
      sfx.play("alert", 0.8);
      const text = this.attackAlert(ev);
      if (text) hud.alert(text, ev.x, ev.y);
    }
    hud.ping(ev.x, ev.y);
  }

  /** The line for an attack on the player, or null when the game already said so by dropping to 1×. */
  private attackAlert(ev: Extract<FxEvent, { type: "hit" }>): string | null {
    const { world } = this.d;
    const aware = this.d.aware();
    const hq = ev.building && world.buildings.get(ev.id)?.kind === "hq";
    const goliath = !ev.building && !!world.units.get(ev.id)?.goliath;
    // (a drop to 1× for this attack already put "Speed 1× — HQ under attack" in the ticker)
    if (
      (hq && aware.slowedFor("hq")) ||
      (goliath && aware.slowedFor("goliath"))
    )
      return null;
    if (hq) return "HQ under attack!";
    if (goliath) return "Goliath under attack!";
    return ev.building ? "Base under attack!" : "Units under attack!";
  }

  private rankUp(ev: Extract<FxEvent, { type: "rankUp" }>): void {
    const { world, vision, entities, fx } = this.d;
    const u = world.units.get(ev.id);
    // (a Veterans crate promotes a hidden Sniper Team too: no gold ring on its spot)
    if (!u || !vision.unitVisible(u)) return;
    const p = entities.pos(u.id);
    fx.pulse(
      u.x,
      u.y,
      0xffd66e,
      1,
      UNITS[u.kind].domain === "air" && p ? p.h - 0.1 : undefined,
    );
    if (u.faction === PLAYER && !voices.answers(this.d.voiceHooks()))
      sfx.play("rank", 0.7); // else a voiced sparkle
  }
}
