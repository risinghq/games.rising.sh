import type * as THREE from "three";
import { sfx, type SfxName } from "../../../core/audio";
import type {
  Biome,
  Faction,
  FxEvent,
  Projectile,
  WeaponFx,
} from "../../../sim/types";
import { modelMesh, rubbleGeometry } from "../../three/models";
import { TEX, type EmitCfg } from "../../three/particles";
import type { P3, View } from "../../three/view";
import { fireBeam } from "./beam";
import {
  BURN_SMOKE,
  DAMAGE_SMOKE,
  DEBRIS,
  EMBERS,
  FIRE,
  GUNSMOKE,
  HEAL,
  HEARTS,
  RAIL_WAKE,
  SMOKE,
  SPARKS,
  STEAM,
  tintedSparks,
  WELD,
} from "./emitters";
import { Fliers } from "./fliers";
import { inFog } from "./fog";
import { Ground } from "./ground";
import { Light } from "./light";
import { ShellsView } from "./shells";

type ShotEvent = Extract<FxEvent, { type: "shot" }>;

/**
 * What the weapon fx need from the robot squads on show (EntityRenderer
 * provides it): a squad's volley leaves every standing robot's own muzzle.
 */
export interface SquadFire {
  /** Robots of unit `id` taking part in this volley (rig indices), or null if it isn't a squad on show. */
  shooters(id: number, fx: WeaponFx): number[] | null;
  /** Robot `i` of squad `id` fires now: it kicks, and this is its muzzle (null if it has gone down). */
  fire(id: number, i: number): P3 | null;
  /** Did a squad on show just die at (x, y)? (Its robots topple: no vehicle fireball.) */
  diedAt(x: number, y: number): boolean;
}

const LASER_TINT: Record<Faction, number> = {
  blue: 0x7fd4ff,
  red: 0xff6a4a,
  green: 0x8affa6,
  purple: 0xd6a4ff,
};
/** Rubble piles kept on the ground before the oldest is cleared away. */
const RUBBLE_KEPT = 40;

/**
 * The battle's visual effects: what a shot, a blast or a game event looks and
 * sounds like. It plays them with the pieces it owns: `light` (blooms and
 * rings), `ground` (dust, spray, lava), `fliers` (tracers and missiles in the
 * air) and `shells` (the sim's slow projectiles).
 */
export class Fx {
  /** Robot squads on show (set by the entity renderer). */
  squads: SquadFire | null = null;
  private readonly light: Light;
  private readonly ground: Ground;
  private readonly fliers: Fliers;
  private readonly shells: ShellsView;
  private rubbles: THREE.Object3D[] = [];

  constructor(
    private v: View,
    biome: Biome,
    /** Volume for a sound at tile point (x, y): 0 when far off-screen. */
    private earshot: (x: number, y: number) => number,
  ) {
    this.light = new Light(v);
    this.ground = new Ground(v, biome);
    this.fliers = new Fliers(v);
    this.shells = new ShellsView(v);
  }

  /** Where a slow shell leaves its barrel when not from the usual low point (see ShellsView.from). */
  set shellFrom(from: ((sourceId: number) => P3 | null) | null) {
    this.shells.from = from;
  }

  /** A sound at tile point (x, y): as loud as it is close to the view. */
  sound(name: SfxName, x: number, y: number, vol = 1): void {
    sfx.play(name, vol * this.earshot(x, y));
  }

  emit(cfg: EmitCfg, p: P3, n: number): void {
    this.v.particles.emit(cfg, p.x, p.y, p.h, n);
  }

  // ------------------------------------------------------------- shots ---

  /** A weapon fired from `from` toward `to` (tiles + height). `faction` colours lasers. */
  shot(ev: ShotEvent, from: P3, to: P3, faction: Faction): void {
    const fx: WeaponFx = ev.fx;
    const flash = (scale: number, tint = 0xffd27a) =>
      this.light.muzzle(from, scale, tint);
    const squad = this.squads?.shooters(ev.sourceId, fx);
    if (squad) {
      this.volley(ev, squad, from, to);
      return;
    }
    switch (fx) {
      case "cannon":
        flash(0.5);
        this.emit(GUNSMOKE, from, 1);
        this.fliers.tracer(from, to, 1, () => this.impact(to, 0.35, ev.air));
        this.sound("cannon", from.x, from.y, 0.8);
        break;
      case "heavy-cannon":
        flash(0.95);
        this.emit({ ...GUNSMOKE, size: [0.22, 0.3] }, from, 2);
        this.fliers.tracer(from, to, 1.8, () => this.impact(to, 0.7, ev.air));
        this.sound("heavy", from.x, from.y);
        break;
      case "mg":
        flash(0.34);
        this.fliers.tracer(from, to, 0.6);
        this.sound("mg", from.x, from.y, 0.6);
        break;
      case "flak": {
        flash(0.42);
        this.fliers.tracer(from, to, 0.7, () => {
          const p = {
            x: to.x + (Math.random() - 0.5) * 0.45,
            y: to.y + (Math.random() - 0.5) * 0.45,
            h: to.h + (Math.random() - 0.3) * 0.4,
          };
          this.light.flash(p, 0.55, 0xffb35a);
          this.emit(
            { ...this.ground.smoke, size: [0.22, 0.28], life: [600, 1000] },
            p,
            1,
          );
          this.emit(SPARKS, p, 3);
        });
        this.sound("flak", from.x, from.y, 0.7);
        break;
      }
      case "rockets":
        for (const side of [-1, 1]) {
          const nx = -(to.y - from.y);
          const ny = to.x - from.x;
          const len = Math.hypot(nx, ny) || 1;
          const o = {
            x: from.x + (nx / len) * 0.11 * side,
            y: from.y + (ny / len) * 0.11 * side,
            h: from.h,
          };
          this.fliers.missile(o, to, 240 + side * 30, false, () =>
            this.impact(to, 0.45, ev.air),
          );
        }
        this.light.flash(from, 0.35, 0xffc070, 0.7);
        this.sound("rocket", from.x, from.y, 0.7);
        break;
      case "missile":
        this.fliers.missile(from, to, 420, true, () =>
          this.impact(to, 0.5, ev.air),
        );
        this.light.flash(from, 0.3, 0xffc070, 0.7);
        this.sound("missile", from.x, from.y, 0.7);
        break;
      case "laser":
        this.beam(from, to, LASER_TINT[faction], 5, 200);
        this.light.flash(from, 0.42, LASER_TINT[faction]);
        this.light.flash(to, 0.6, LASER_TINT[faction]);
        this.emit(SPARKS, to, 3);
        this.sound("laser", from.x, from.y, 0.7);
        break;
      case "shell":
        flash(0.85);
        this.emit({ ...GUNSMOKE, size: [0.22, 0.3] }, from, 3);
        this.sound("shell", from.x, from.y);
        break;
      case "bomb":
        this.sound("bomb", from.x, from.y, 0.6);
        break;
      case "rifle":
        flash(0.24);
        this.fliers.tracer(from, to, 0.45);
        this.sound("rifle", from.x, from.y, 0.55);
        break;
      case "snipe":
        this.rail(from, to);
        break;
    }
  }

  /**
   * A robot squad's volley: each standing robot fires from its own muzzle a
   * beat apart (it kicks as its shot leaves) — a crackle of rifle tracers,
   * a ripple of shoulder rockets with backblast, or one rail-rifle streak.
   */
  private volley(ev: ShotEvent, robots: number[], from: P3, to: P3): void {
    const id = ev.sourceId;
    const spread = ev.fx === "snipe" ? 0 : ev.fx === "rockets" ? 0.18 : 0.3;
    robots.forEach((i, k) => {
      const delay =
        ev.fx === "rockets"
          ? k * 120 + Math.random() * 40
          : ev.fx === "rifle"
            ? k * 30 + Math.random() * 70
            : 0;
      const go = () => {
        const m = this.squads?.fire(id, i) ?? (k === 0 ? from : null);
        if (!m) return;
        const t = {
          x: to.x + (Math.random() - 0.5) * spread,
          y: to.y + (Math.random() - 0.5) * spread,
          h: to.h + (Math.random() - 0.4) * spread * 0.5,
        };
        if (ev.fx === "rifle") {
          this.light.muzzle(m, 0.2, 0xffd27a);
          this.fliers.tracer(
            m,
            t,
            0.42,
            k < 2
              ? () => this.emit({ ...SPARKS, size: [0.12, 0.18] }, t, 2)
              : undefined,
          );
          if (k === 0) this.sound("rifle", m.x, m.y, 0.55);
        } else if (ev.fx === "rockets") {
          // the launcher's backblast puffs out behind the robot
          const dx = t.x - m.x;
          const dy = t.y - m.y;
          const d = Math.hypot(dx, dy) || 1;
          this.emit(
            { ...GUNSMOKE, size: [0.12, 0.17] },
            { x: m.x - (dx / d) * 0.24, y: m.y - (dy / d) * 0.24, h: m.h },
            2,
          );
          this.light.flash(m, 0.3, 0xffc070, 0.75);
          this.fliers.missile(m, t, 280, false, () =>
            this.impact(t, 0.42, ev.air),
          );
          this.sound("rocket", m.x, m.y, 0.55);
        } else this.rail(m, t);
      };
      if (delay > 0) this.v.tweens.after(delay, go);
      else go();
    });
  }

  /** The Sniper's rail shot: one instant, white-hot streak, a glowing wake along it and a crack. */
  private rail(from: P3, to: P3): void {
    this.beam(from, to, 0xffc65a, 3.2, 300);
    this.light.muzzle(from, 0.36, 0xfff0c8);
    this.light.flash(to, 0.45, 0xffe2a0);
    this.emit(SPARKS, to, 5);
    const n = Math.max(
      2,
      Math.round(Math.hypot(to.x - from.x, to.y - from.y) * 1.6),
    );
    for (let i = 1; i < n; i++) {
      const k = i / n;
      this.emit(
        RAIL_WAKE,
        {
          x: from.x + (to.x - from.x) * k,
          y: from.y + (to.y - from.y) * k,
          h: from.h + (to.h - from.h) * k,
        },
        1,
      );
    }
    this.sound("snipe", from.x, from.y, 0.8);
  }

  beam(from: P3, to: P3, tint: number, width: number, dur: number): void {
    fireBeam(this.v, from, to, tint, width, dur);
  }

  heal(from: P3, to: P3): void {
    this.beam(from, to, 0x7dff9a, 3.5, 420);
    this.emit(HEAL, to, 2);
    this.sound("heal", to.x, to.y, 0.35);
  }

  sparks(p: P3, n: number, tints?: number[]): void {
    this.emit(tints ? tintedSparks(tints) : SPARKS, p, n);
  }

  // ------------------------------------------------------ unit casualties ---

  /** A robot goes down: a spray of sparks and a clank where it lands. */
  robotDown(p: P3): void {
    this.emit(
      { ...SPARKS, size: [0.13, 0.2], speed: [0.6, 2.2], up: [0.6, 1.8] },
      p,
      6,
    );
    this.emit(
      { ...DEBRIS, size: [0.07, 0.11], speed: [0.4, 1.4], up: [1, 2] },
      p,
      2,
    );
    this.light.flash(p, 0.32, 0xffd27a, 0.7);
    this.sound("clank", p.x, p.y, 0.5);
  }

  /** A Mastodon grinds through a squad: sparks and scrap kicked out from under its tracks. */
  crush(x: number, y: number): void {
    const p = { x, y, h: this.v.terrain.surfaceAt(x, y) + 0.08 };
    this.emit({ ...SPARKS, speed: [0.8, 2.6], up: [0.4, 1.6] }, p, 7);
    this.emit(
      { ...DEBRIS, size: [0.08, 0.13], speed: [0.8, 2], up: [1.2, 2.4] },
      p,
      3,
    );
    this.kick(x, y, 1);
    this.sound("crush", x, y, 0.75);
  }

  /** A dropship's downwash where squads climb aboard or jump down: dust blown out along the ground. */
  wash(x: number, y: number, n = 3): void {
    for (let i = 0; i < n; i++)
      this.kick(
        x + (Math.random() - 0.5) * 0.5,
        y + (Math.random() - 0.5) * 0.5,
        1,
      );
    this.sound("thrust", x, y, 0.5);
  }

  /** A robot lands from a drop: a thruster blip and a puff of dust. */
  landing(p: P3): void {
    this.light.flash({ x: p.x, y: p.y, h: p.h + 0.04 }, 0.28, 0xffb347, 0.7);
    this.dust(p.x, p.y);
  }

  // --------------------------------------------------------- explosions ---

  private impact(p: P3, size: number, air: boolean): void {
    this.emit(SPARKS, p, Math.round(3 + size * 4));
    if (size > 0.4) this.boom(p, size * 0.6, air, false, 1, 0.7);
    else {
      this.light.flash(p, size * 1.2, 0xffc26a);
      this.light.muzzle(p, size * 1.3, 0xffe2b0);
    }
    if (!air && size > 0.3) this.dust(p.x, p.y);
  }

  /**
   * A layered blast: a brief white-hot flash, a fireball of ragged flame
   * that cools from yellow to red and burns out fast as it swells (so it
   * hands over to the smoke instead of lingering as a muddy ball), a hot
   * core glowing inside the smoke a moment longer, a column of sun-lit
   * smoke that outlives it all, and on the ground a shock ring, a skirt of
   * kicked-up dust and a scorch mark (spray and no scorch on water).
   * `flashK`/`flashA` size the bloom: small deaths keep it modest so the
   * fight underneath stays readable; building deaths keep the full flare.
   */
  private boom(
    p: P3,
    size: number,
    air: boolean,
    decal: boolean,
    flashK = 1.5,
    flashA = 1,
  ): void {
    const pt = this.v.particles;
    // big blasts overlap many additive puffs: dim each so the fireball stays orange, not white
    const k = size > 1 ? 1 / Math.sqrt(size) : 1;
    this.light.blastFlash(p, size, flashK, flashA, k);
    const n = (a: number, b: number) => Math.round(a + size * b);
    // smoke first, so the fire draws over it
    pt.emit(
      {
        ...this.ground.smoke,
        size: [0.32 * size + 0.18, 0.45 * size + 0.22],
        life: [1100 + size * 300, 1900 + size * 500],
        up: [0.4, 0.75 + size * 0.2],
        speed: [0.1, 0.25 + size * 0.2],
      },
      p.x,
      p.y,
      p.h + 0.15,
      n(1.5, 2.5),
    );
    // the fireball's body: opaque flame (reads on snow and sand alike), loosely clustered so it
    // billows rather than merging into one disc, that burns out fast into the smoke behind it
    pt.emit(
      {
        tex: TEX.fire,
        life: [280 + size * 40, 460 + size * 90],
        speed: [0.2 * size, 0.9 * size + 0.2],
        up: [0.3, 0.9],
        drag: 0.12,
        size: [0.3 * size + 0.1, 0.55 * size + 0.16],
        grow: [1.5, 2.3],
        easeOut: true,
        spin: 1.6,
        spread: 0.14 * size,
        alpha: [1, 0],
        fadeFast: true,
        tints: [0xffdc8a, 0xffc060, 0xffa848],
        end: 0xc4400e,
      },
      p.x,
      p.y,
      p.h + 0.1,
      n(2, 3),
    );
    // its hot core, still glowing inside the smoke a moment after the flames are spent
    pt.emit(
      {
        tex: TEX.fire,
        additive: true,
        life: [300, 480 + size * 90],
        speed: [0.05 * size, 0.25 * size],
        up: [0.2, 0.5],
        drag: 0.2,
        size: [0.36 * size + 0.1, 0.5 * size + 0.12],
        grow: [1.2, 1.5],
        easeOut: true,
        spin: 1.6,
        alpha: [0.65 * k, 0],
        tints: [0xffa040, 0xffb347],
        end: 0xa82c08,
      },
      p.x,
      p.y,
      p.h + 0.1,
      n(1, 2),
    );
    if (size >= 0.9) this.emit(EMBERS, p, n(-1, 3));
    if (!air && size >= 0.5) {
      this.shock(p.x, p.y, size, 0xffd9a0, 0.32);
      if (size >= 0.6) this.kick(p.x, p.y, n(1, 3));
    }
    if (decal && !air) this.decal(p.x, p.y, size);
  }

  /** A slow pillar of dark smoke over a big blast (buildings, orbital strikes). */
  plume(x: number, y: number, h: number, size: number, n: number): void {
    this.v.particles.emit(
      {
        ...SMOKE,
        life: [2400, 3600],
        up: [0.5, 1.0],
        speed: [0.05, 0.25],
        size: [0.5 * size, 0.7 * size],
        grow: [2.4, 3.2],
        alpha: [0.75, 0],
        tints: this.ground.plumeTints,
        end: 0x8a857e,
        spread: 0.35 * size,
        fadeIn: 0.2,
      },
      x,
      y,
      h,
      n,
    );
  }

  explosion(ev: Extract<FxEvent, { type: "explosion" }>, at: P3): void {
    if (ev.kind === "building") {
      const size = ev.size;
      for (let i = 0; i < 3 + size * 2; i++) {
        const o = {
          x: at.x + (Math.random() - 0.5) * size * 0.8,
          y: at.y + (Math.random() - 0.5) * size * 0.8,
          h: at.h + Math.random() * 0.5,
        };
        this.v.tweens.after(i * 110, () =>
          this.boom(o, 1.2 + Math.random() * 0.8, false, i === 0, 1.2, 0.75),
        );
      }
      this.emit(
        { ...DEBRIS, speed: [1.2, 3.4], size: [0.14, 0.28] },
        { ...at, h: at.h + 0.4 },
        16,
      );
      this.shock(at.x, at.y, size * 0.9, 0xffe0b0, 0.6, 420);
      this.v.tweens.after(250, () =>
        this.plume(
          at.x,
          at.y,
          at.h + 0.3,
          0.8 + size * 0.25,
          3 + Math.round(size * 2),
        ),
      );
      // camera shake is decided by render/juice-view.ts (on-screen deaths only)
      this.sound("bigExplosion", at.x, at.y);
    } else if (
      ev.kind === "unit" &&
      !ev.air &&
      this.squads?.diedAt(ev.x, ev.y)
    ) {
      // a robot squad wiped out: its last robots topple in sparks (render/entities/), no fireball
      this.emit({ ...SPARKS, speed: [0.8, 2.6] }, { ...at, h: at.h + 0.1 }, 6);
      this.light.flash(at, 0.5, 0xffd27a, 0.6);
    } else if (ev.kind === "unit") {
      // small hulls pop smaller; Mastodons and Hornets keep their big fireball. A ground
      // unit's wreck appears where it died: the blast erupts out of it, not hidden inside it
      const c = ev.air ? at : { x: at.x, y: at.y, h: at.h + 0.22 };
      this.boom(
        c,
        ev.size >= 1 ? 0.8 + ev.size : 0.5 + ev.size * 0.85,
        ev.air,
        true,
        0.9,
        0.85,
      );
      this.emit(DEBRIS, c, 7);
      this.emit(SPARKS, c, 5);
      this.sound("explosion", at.x, at.y, 0.9);
      // the wreck falls to the ground and burns out there (over water or lava it sinks: render/wrecks.ts splashes it)
      if (ev.air && !this.liquid(at.x, at.y))
        this.v.tweens.after(300, () =>
          this.boom(
            { x: at.x, y: at.y, h: this.v.terrain.surfaceAt(at.x, at.y) + 0.3 },
            0.6,
            false,
            true,
          ),
        );
    } else {
      this.boom(at, 0.5 + ev.size * 0.7, false, true, 1.1, 0.8);
      this.emit(DEBRIS, at, 3);
      this.sound("explosion", at.x, at.y, 0.7);
    }
  }

  /**
   * A Goliath's death blast: its reactor going (a fireball no bigger than a
   * Mastodon's, sparks and shards out of its chest at `at`) — the fall is
   * the show, not the blast (render/goliath.ts topples it).
   */
  goliathBlast(at: P3): void {
    this.boom(at, 1.2, false, false, 1, 0.85);
    this.emit({ ...SPARKS, speed: [1, 3.4] }, at, 10);
    this.emit(DEBRIS, at, 8);
    this.sound("explosion", at.x, at.y, 0.9);
  }

  /**
   * Something huge hits the ground at (x, y) — a toppled Goliath, one dropped
   * off its lift: a blast front, dirt thrown out all round, shards, a dust
   * cloud rolling out (spray on water), `size` tiles across.
   */
  slam(x: number, y: number, size: number): void {
    const h = this.v.terrain.surfaceAt(x, y);
    this.shock(x, y, size, 0xffe6c0, 0.55, 520);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.random() * 0.4;
      const r = size * (0.25 + Math.random() * 0.25);
      this.kick(x + Math.cos(a) * r, y + Math.sin(a) * r, 1);
    }
    this.emit(
      { ...DEBRIS, speed: [1, 3], size: [0.12, 0.24] },
      { x, y, h: h + 0.2 },
      12,
    );
    for (let i = 0; i < 6; i++)
      this.dust(
        x + (Math.random() - 0.5) * size,
        y + (Math.random() - 0.5) * size,
        2,
      );
  }

  /** Shards of metal or rock tossed up. */
  debris(p: P3, n: number): void {
    this.emit(DEBRIS, p, n);
  }

  // ------------------------------------------------------------ rubble ---

  private decal(x: number, y: number, size: number): void {
    if (this.liquid(x, y)) return; // (nothing scorches water or lava)
    this.light.scorch(x, y, size);
  }

  /** Rubble left where a building stood (+ scorch). */
  rubble(x: number, y: number, size: number): THREE.Object3D {
    const m = modelMesh(rubbleGeometry(size, Math.floor(Math.random() * 4)));
    m.position.set(x, this.v.terrain.heightAt(x, y), y);
    m.rotation.y = Math.floor(Math.random() * 4) * (Math.PI / 2);
    this.v.scene.add(m);
    this.rubbles.push(m);
    if (this.rubbles.length > RUBBLE_KEPT) {
      const old = this.rubbles.shift();
      if (old) this.v.scene.remove(old);
    }
    this.decal(x, y, size * 1.4);
    return m;
  }

  /**
   * Damage smoke off `p`, a point on a building's roof; `burning` (badly
   * hurt) adds flames, licking up from the roof itself, and blacker smoke.
   * The smoke is born half a puff above the roof, so the roof doesn't clip
   * it as it fades in. Not under the fog: a remembered enemy building is
   * drawn from memory, and a plume would give away how hurt it is now.
   */
  buildingSmoke(p: P3, burning: boolean, always = false): void {
    // (`always`: smoke off something the enemy always sees, a Goliath's or a Gantry's)
    if (!always && inFog(p.x, p.y)) return;
    const pt = this.v.particles;
    const cfg = burning ? BURN_SMOKE : DAMAGE_SMOKE;
    pt.emit(cfg, p.x, p.y, p.h + cfg.size[1] / 2, 1);
    if (burning) {
      pt.emit(FIRE, p.x, p.y, p.h + 0.05, 2);
      this.light.firelight(p);
      if (Math.random() < 0.35) this.emit(EMBERS, p, 1);
    }
  }

  // --------------------------------------------------- goliath and support ---

  /** Steam venting at `p` (a Goliath's hydraulics). */
  steam(p: P3, n = 1): void {
    this.emit(STEAM, p, n);
  }

  /** Hearts bubbling up from `p` (Robot Love). */
  hearts(p: P3, n = 1): void {
    this.emit(HEARTS, p, n);
  }

  /**
   * The big moment of Robot Love at (x, y, h): one huge heart swelling up,
   * a ring of hearts flung out all round, a soft pink bloom and a ring of
   * light across the ground.
   */
  heartBurst(x: number, y: number, h: number): void {
    this.light.heartRing(x, y, h, HEARTS.tints);
    this.light.flash({ x, y, h }, 2.2, 0xff8cc6, 0.7);
    this.light.pulse(x, y, 0xff5fa2, 2.6);
  }

  /** A welding arc at `p`: a white flicker and a spatter of sparks. */
  weld(p: P3, n = 4): void {
    this.light.flash(p, 0.32, 0xfff4e0, 0.9);
    this.emit(WELD, p, n);
  }

  // ----------------------------------------------- light and ground, passed on ---

  /** A quick additive bloom. */
  flash(p: P3, scale: number, tint: number, alpha = 1): void {
    this.light.flash(p, scale, tint, alpha);
  }

  /** A blast front racing out along the ground. */
  shock(
    x: number,
    y: number,
    size: number,
    tint: number,
    alpha = 0.6,
    ms = 300,
  ): void {
    this.light.shock(x, y, size, tint, alpha, ms);
  }

  /** An expanding ring on the ground. */
  pulse(x: number, y: number, tint: number, scale = 1.2, h?: number): void {
    this.light.pulse(x, y, tint, scale, h);
  }

  /** A ring of light racing out along the ground from radius `r0` to `r1` tiles over `ms`. */
  ring(
    x: number,
    y: number,
    tint: number,
    r0: number,
    r1: number,
    ms: number,
    alpha = 1,
  ): void {
    this.light.ring(x, y, tint, r0, r1, ms, alpha);
  }

  /** A command marker where the player tapped (move / attack). */
  marker(x: number, y: number, tint: number): void {
    this.light.marker(x, y, tint);
  }

  /** Is tile point (x, y) open water or lava? */
  liquid(x: number, y: number): boolean {
    return this.ground.liquid(x, y);
  }

  /** A puff of dust off the ground (mist off water). */
  dust(x: number, y: number, n = 1): void {
    this.ground.dust(x, y, n);
  }

  /** Dirt thrown outward along the ground; spray or fire off water or lava. */
  kick(x: number, y: number, n: number): void {
    this.ground.kick(x, y, n);
  }

  /** Something hits the water (spray) or plunges into the lava (a gout of fire and sparks). */
  splash(x: number, y: number, n: number): void {
    this.ground.splash(x, y, n);
  }

  // ------------------------------------------------------------ per frame ---

  update(dtMs: number): void {
    this.fliers.update(dtMs);
  }

  /** Draw the sim's slow projectiles (shells arc, bombs fall). */
  projectiles(
    list: Projectile[],
    alpha: number,
    prev: Map<number, { x: number; y: number }>,
  ): void {
    this.shells.draw(list, alpha, prev);
  }
}
