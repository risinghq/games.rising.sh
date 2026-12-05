// fallow-ignore-file unused-class-member
import * as THREE from "three";
import { GOLIATH, TICK_RATE, UNITS } from "@/sim/balance";
import { goliathReach } from "@/sim/goliath";
import { isStunned } from "@/sim/stun";
import type {
  Faction,
  FxEvent,
  GoliathMode,
  GoliathWeapon,
  Unit,
  WeaponFx,
} from "@/sim/types";
import {
  GoliathRig,
  type GoliathGun,
  type GoliathPose,
} from "../../three/goliath";
import { clearOfFog } from "../../three/materials";
import { unitScale } from "../../three/models";
import type { GroundGfx } from "../../three/ground-gfx";
import { Ease } from "../../three/tween";
import type { P3 } from "../../three/view";
import { LIFT_H, LiftCables } from "./cables";
import type { GoliathHost } from "./host";
import { LoveScript } from "./love";
import { drawMarks, MARK_COLOUR } from "./marks";
import { angleDelta, clamp01, lerp, smoothstep } from "@/core/ease";
import { p3 } from "./motion";
import { Topple } from "./topple";

/**
 * A Goliath on the map (render only: it reads the sim and never writes it).
 * EntityRenderer keeps one GoliathView per Goliath and feeds it every frame.
 *
 * It walks on planted feet with dust at every footfall, its torso twisting to
 * whatever it shoots, each weapon kicking from its own muzzle. Anchoring, it
 * sinks on its hydraulics, splays its legs, swings out its stabiliser spikes
 * and drives them in (dust, a thump, a little shake), then unfolds its hopper
 * and crane while its build ring pulses out in team colour; packing up runs
 * the same in reverse with steam. Damage shows per weapon: a smoking shoulder
 * when the mortars are down, a dark eye when the laser is, cannons hanging
 * limp; a reboot relights the eye in flickers and cycles the mortar tubes.
 * Lifted, it hangs between its two Condors on four cables (cables.ts), legs
 * dangling. Destroyed, it staggers and topples (topple.ts). Robot Love is
 * love.ts; its rings on the ground are marks.ts.
 */

const tmp = new THREE.Vector3();

/** How far weapon `k` of Goliath `u` is through its reboot (0–1, at the frame's fraction of a tick), or -1 if it isn't rebooting. */
function rebooted(u: Unit, k: GoliathWeapon, tickFrac: number): number {
  const ws = u.goliath!.weapons[k];
  return ws.reboot >= 0
    ? clamp01(
        1 - (ws.reboot + tickFrac) / Math.round(GOLIATH.reboot * TICK_RATE),
      )
    : -1;
}

/** The latest tick any of its weapons fired. */
function lastFired(g: NonNullable<Unit["goliath"]>): number {
  const W = g.weapons;
  return Math.max(
    W.mg.firedTick,
    W.mortars.firedTick,
    W.laser.firedTick,
    W.cannons.firedTick,
  );
}

/** How far down, spiked and unfolded the legs should be, `k` of the way through `mode`. Packing starts from where it was. */
function legTargets(
  mode: GoliathMode,
  k: number,
  from: { lower: number; spikes: number; unfold: number },
): { lower: number; spikes: number; unfold: number } {
  if (mode === "anchoring")
    return {
      lower: smoothstep(0, 0.4, k),
      spikes: smoothstep(0.22, 0.62, k),
      unfold: smoothstep(0.55, 0.95, k),
    };
  if (mode === "anchored") return { lower: 1, spikes: 1, unfold: 1 };
  if (mode === "packing")
    return {
      unfold: Math.min(from.unfold, 1 - smoothstep(0, 0.35, k)),
      spikes: Math.min(from.spikes, 1 - smoothstep(0.3, 0.6, k)),
      lower: Math.min(from.lower, 1 - smoothstep(0.55, 0.97, k)),
    };
  return { lower: 0, spikes: 0, unfold: 0 };
}

/** Which gun fires a weapon's shot, alternating left and right where it has two. */
const GUNS: Record<"cannon" | "pod" | "mg", [GoliathGun, GoliathGun]> = {
  cannon: ["cannonL", "cannonR"],
  pod: ["podL", "podR"],
  mg: ["mgL", "mgR"],
};

/** The stabiliser spikes' rods (their points bite the ground). */
const RODS = ["rodFL", "rodFR", "rodBL", "rodBR"] as const;

/** The Goliath's height above its root (model units): bars and labels sit above it. */
const GOLIATH_TOP = 2.55;

export class GoliathView {
  readonly rig: GoliathRig;
  readonly faction: Faction;
  readonly id: number;
  /** Rendered ground point, body height (hanging under a lift: above the ground), hull and torso facing. */
  gx: number;
  gy: number;
  bh = 0;
  face: number;
  private aim: number;
  /** Threat ring radius as drawn: eases to its reach as weapons go and come back. */
  reach: number;
  /** Anchoring as shown: body lowered, spikes, hopper and crane (0–1 each). */
  private lower = 0;
  private spikes = 0;
  private unfold = 0;
  private mode: GoliathMode = "walking";
  /** How far into its current mode change (0–1, never backward), and where packing up started from. */
  private modeK = 0;
  private packFrom = { lower: 1, spikes: 1, unfold: 1 };
  /** The build ring's flare as it anchors (1 → 0). */
  ringFlash = 0;
  private eye = 1;
  private droop = 0;
  private pods = 0;
  private side = { cannon: 0, pod: 0, mg: 0 };
  private last: Partial<Record<WeaponFx, GoliathGun>> = {};
  /** Where its last mortar shell left (for the shell's arc), or null. */
  private shell: P3 = { x: 0, y: 0, h: 0 };
  private shellSet = false;
  /** Hanging height under a lift (tiles) and its fall speed when dropped. */
  private hangH = 0;
  private vy = 0;
  private dropping = false;
  /** Walking off its Gantry's cradle: the offset from its spawn point, eased away. */
  private rollout: {
    dx: number;
    dy: number;
    dh: number;
    t: number;
    dur: number;
  } | null = null;
  /** ms since it rolled out (its eye lights up), -1 once done. */
  private boot = -1;
  private pitch = 0;
  private time = 0;
  private smokeT = 0;
  private sparkT = 0;
  private steamT = 0;
  private stepT = 0;
  private visible = true;
  private readonly cables: LiftCables;
  private fall: Topple | null = null;
  /** This frame's pose for the rig (reused, no per-frame garbage), and the ground under its feet. */
  private pose: GoliathPose = {
    dt: 0,
    speed: 0,
    lower: 0,
    spikes: 0,
    unfold: 0,
    yaw: 0,
    pitch: 0,
    droop: 0,
    pods: 0,
    eye: 1,
    hang: 0,
    crane: 0,
    look: 0,
  };
  private ground = (x: number, z: number) => this.host.v.terrain.groundAt(x, z);
  /** Robot Love: walking to meet the one it fell for (render-driven: the sim has stopped at the draw). */
  private script: LoveScript | null = null;

  constructor(
    private host: GoliathHost,
    u: Unit,
    /** It just rolled out of a Gantry: it starts on the cradle at (x, y), standing at height h. */
    from: { x: number; y: number; h: number } | null,
  ) {
    this.id = u.id;
    this.faction = u.faction;
    this.rig = new GoliathRig(u.faction);
    this.cables = new LiftCables(host, this.rig);
    this.rig.root.scale.setScalar(unitScale("goliath"));
    clearOfFog(this.rig.root);
    this.rig.onStep = (_i, p) => this.footfall(p);
    this.gx = u.x;
    this.gy = u.y;
    this.face = this.aim = u.facing;
    this.reach = goliathReach(u);
    const g = u.goliath;
    if (g) {
      // (one seen first anchored, out of a fed match's skip or a Nomads start, is simply dug in)
      this.mode = g.mode;
      const settled = g.mode === "anchored" || g.mode === "packing" ? 1 : 0;
      this.lower = this.spikes = this.unfold = settled;
      this.droop = g.weapons.cannons.online ? 0 : 1;
      this.eye = g.weapons.laser.online ? 1 : 0;
      this.pods = g.weapons.mortars.online ? 0 : -0.45;
    }
    if (from) {
      const d = Math.hypot(u.x - from.x, u.y - from.y);
      const dh = from.h - host.v.terrain.groundAt(from.x, from.y);
      this.rollout = {
        dx: from.x - u.x,
        dy: from.y - u.y,
        dh,
        t: 0,
        dur: Math.max(1200, (d / 1.15) * 1000),
      };
      this.face = Math.atan2(u.x - from.x, -(u.y - from.y));
      this.boot = 0;
      this.eye = 0;
      this.gx = from.x;
      this.gy = from.y;
    }
    this.bh =
      host.v.terrain.groundAt(this.gx, this.gy) + (this.rollout?.dh ?? 0);
    this.place(this.gx, this.gy);
  }

  get root(): THREE.Group {
    return this.rig.root;
  }

  /** Height (tiles) of its top above its body point. */
  get top(): number {
    return GOLIATH_TOP * this.rig.root.scale.x;
  }

  // ------------------------------------------------------------ events ---

  /** A shot is fired: the gun it leaves kicks (two-gun weapons take turns). */
  fired(fx: WeaponFx): void {
    let gun: GoliathGun;
    if (fx === "laser") gun = "eye";
    else {
      const kind =
        fx === "shell"
          ? "pod"
          : fx === "heavy-cannon" || fx === "cannon"
            ? "cannon"
            : "mg";
      gun = GUNS[kind][this.side[kind]]!;
      this.side[kind] ^= 1;
    }
    this.last[fx] = gun;
    this.rig.kick(gun);
  }

  /** Where the last shot of this weapon left the Goliath (world tiles + height). */
  muzzle(fx: WeaponFx): P3 {
    const gun =
      this.last[fx] ??
      (fx === "laser"
        ? "eye"
        : fx === "shell"
          ? "podL"
          : fx === "heavy-cannon"
            ? "cannonL"
            : "mgL");
    this.rig.muzzle(gun, tmp);
    const out = { x: tmp.x, y: tmp.z, h: tmp.y };
    if (fx === "shell") {
      this.shell.x = out.x;
      this.shell.y = out.y;
      this.shell.h = out.h;
      this.shellSet = true;
    }
    return out;
  }

  /** Where its latest mortar shell left its shoulder (for the shell's arc), or null. */
  shellFrom(): P3 | null {
    return this.shellSet ? this.shell : null;
  }

  /** Its sim events: anchoring and packing, weapons going and coming back, the lift. */
  onFx(ev: FxEvent): void {
    if (ev.type === "goliathLift" && ev.state === "dropped") {
      // a Condor went down: it falls off its cables
      this.dropping = true;
      this.vy = 0;
    }
    if (!this.visible) return;
    const fx = this.host.fx;
    const x = this.gx;
    const y = this.gy;
    if (ev.type === "goliathMode") {
      if (ev.mode === "anchored") {
        // the build ring pulses out across the ground in team colour
        const R = GOLIATH.buildRing;
        fx.ring(x, y, MARK_COLOUR[this.faction], 0.6, R + 0.4, 900);
        this.host.v.tweens.after(160, () =>
          fx.ring(x, y, MARK_COLOUR[this.faction], 0.4, R, 1100, 0.7),
        );
        this.ringFlash = 1;
      } else if (ev.mode === "packing") {
        // a blast of steam off its hydraulics, a clank as it unlocks
        for (const j of ["thighL", "thighR", "torso"] as const)
          fx.steam(p3(this.rig.point(j, [0, 0.1, 0.2], tmp)), 3);
        fx.sound("packup", x, y);
      } else if (ev.mode === "walking") {
        fx.dust(x, y, 2);
      }
    } else if (ev.type === "goliathWeapon") this.weaponFx(ev.weapon, ev.state);
    else if (ev.type === "goliathLift") {
      if (ev.state === "hooked") {
        fx.sound("hook", x, y);
        fx.wash(x, y, 4);
      } else if (ev.state === "setDown") {
        this.host.v.tweens.after(500, () => {
          fx.dust(this.gx, this.gy, 4);
          fx.sound("stomp", this.gx, this.gy, 0.9);
        });
      }
    }
  }

  /** A weapon went offline (sparks, a power-down), began to reboot, or came back. */
  private weaponFx(
    k: GoliathWeapon,
    state: "offline" | "rebooting" | "online",
  ): void {
    const fx = this.host.fx;
    const pts =
      k === "laser"
        ? ["eye"]
        : k === "cannons"
          ? ["cannonL", "cannonR"]
          : k === "mortars"
            ? ["podL", "podR"]
            : [];
    for (const g of pts as GoliathGun[]) {
      const p = p3(this.rig.muzzle(g, tmp));
      if (state === "offline") {
        fx.sparks(p, 8);
        fx.flash(p, 0.6, 0xffc070, 0.8);
        fx.debris(p, 2);
      } else
        fx.flash(
          p,
          state === "online" ? 0.7 : 0.4,
          state === "online" ? 0xfff0c0 : 0x9fd8ff,
          0.9,
        );
    }
    if (state === "offline") fx.sound("offline", this.gx, this.gy);
    else if (state === "rebooting") fx.sound("reboot", this.gx, this.gy);
  }

  /** A foot came down: dust, a stomp, and the ground shakes a little under a close look. */
  private footfall(p: THREE.Vector3): void {
    if (!this.visible) return;
    const fx = this.host.fx;
    fx.dust(p.x, p.z, 2);
    fx.kick(p.x, p.z, 1);
    if (this.stepT <= 0) {
      this.stepT = 260;
      fx.sound("stomp", p.x, p.z, 0.55);
    }
    const rig = this.host.v.rig;
    if (rig.zoom > 64 && rig.onScreen(p.x, p.z, 40)) rig.shake(70, 0.0009);
  }

  /** Robot Love: it turns to face the Goliath at (px, py), walks to meet it near (mx, my), and falls in love. */
  love(mx: number, my: number, px: number, py: number): void {
    if (this.script || this.fall) return;
    this.rollout = null;
    this.script = new LoveScript(this.gx, this.gy, this.face, mx, my, px, py);
  }

  /** Robot Love, frame by frame: the script moves it, the knees dip in the shy pause, the arms go out. */
  private loveScene(s: LoveScript, dtMs: number, visible: boolean): void {
    const sec = dtMs / 1000;
    const prevFace = this.face;
    const prevX = this.gx;
    const prevY = this.gy;
    s.advance(dtMs);
    this.face = s.face;
    this.gx = s.x;
    this.gy = s.y;
    const moved = Math.hypot(s.x - prevX, s.y - prevY);
    // stood up out of any anchoring, weapons forgotten; a little dip of the knees in the pause
    const ease = 1 - Math.exp(-sec * 6);
    this.lower += (0.3 * Math.sin(Math.PI * s.shy) - this.lower) * ease;
    this.spikes += (0 - this.spikes) * ease;
    this.unfold += (0 - this.unfold) * ease;
    this.droop += (0 - this.droop) * ease;
    this.pods += (0 - this.pods) * ease;
    this.hangH += (0 - this.hangH) * ease;
    this.bh = this.host.v.terrain.groundAt(s.x, s.y) + this.hangH;
    this.place(s.x, s.y);
    this.rig.j.body.rotation.set(0, 0, 0);
    const turn = sec > 0 ? Math.abs(angleDelta(prevFace, this.face)) / sec : 0;
    const p = this.pose;
    p.dt = dtMs;
    p.speed = sec > 0 ? moved / sec + turn * 0.5 : 0;
    p.lower = this.lower;
    p.spikes = this.spikes;
    p.unfold = this.unfold;
    p.yaw = 0;
    p.pitch = 0;
    p.droop = this.droop;
    p.pods = this.pods;
    p.eye = 1;
    p.hang = 0;
    p.crane = 0;
    p.look = 0;
    p.love = s.shy > 0.15 ? 1 : 0;
    p.hug = s.reach;
    p.nod = 0.32 * Math.sin(Math.PI * s.shy) * (1 - s.reach) - 0.12 * s.reach;
    p.ground = this.ground;
    this.rig.update(p);
    this.cables.hide();
    if (visible) s.emit(dtMs, this.host.fx, this.rig);
  }

  /** Back to following the sim (a replay rewound past the meeting). */
  endLove(): void {
    this.script = null;
  }

  /** Is it playing out Robot Love? */
  get inLove(): boolean {
    return this.script !== null;
  }

  // ------------------------------------------------------------ per frame ---

  /**
   * Pose it for this frame: (gx, gy) is its interpolated sim position,
   * `alpha` how far between ticks the frame falls (sim timers run at
   * world.tick - 1 + alpha).
   */
  update(
    u: Unit,
    gx: number,
    gy: number,
    dtMs: number,
    turnK: number,
    alpha: number,
    visible: boolean,
  ): void {
    const w = this.host.world;
    const g = u.goliath!;
    const sec = dtMs / 1000;
    this.time += dtMs;
    this.stepT -= dtMs;
    this.visible = visible;
    if (this.script) {
      this.loveScene(this.script, dtMs, visible);
      return;
    }
    const r = this.rollout;
    if (r) {
      const left = this.advanceRollout(r, dtMs);
      gx += r.dx * left;
      gy += r.dy * left;
    }
    const moved = Math.hypot(gx - this.gx, gy - this.gy);
    this.gx = gx;
    this.gy = gy;
    const prevFace = this.face;
    // (a giant turns slowly)
    this.face += angleDelta(this.face, u.facing) * turnK * 0.55;
    const tickFrac = isStunned(w, u.id) ? 0 : 1 - alpha;
    const idle = w.tick - lastFired(g) > 25;

    const twist = this.trackTarget(u, turnK, idle);
    const spikesBefore = this.spikes;
    const k = this.settleMode(g, tickFrac, sec);
    this.easeWeaponLooks(u, tickFrac, sec);
    this.eye = this.eyeLight(u, tickFrac, dtMs, visible);
    this.reach += (goliathReach(u) - this.reach) * (1 - Math.exp(-sec * 2.5));
    const carrying = g.lift?.phase === "carrying";
    this.liftBody(carrying, sec, visible);
    const hang = clamp01(this.hangH / 0.25);
    this.settleOnGround(gx, gy, sec, hang);

    const turn = sec > 0 ? Math.abs(angleDelta(prevFace, this.face)) / sec : 0;
    const speed = sec > 0 ? moved / sec + turn * 0.5 : 0;
    this.poseRig(dtMs, speed, twist, hang, idle);
    this.cables.update(g.lift?.carriers, carrying, this.hangH, {
      visible,
      bh: this.bh,
      top: this.top,
    });
    if (!visible || dtMs <= 0) return;
    this.anchorEffects(g, k, spikesBefore, dtMs);
    this.damageEffects(u, dtMs);
  }

  /** Walking off the cradle: start where it stood on the Gantry, blend to where the sim has it. Returns the share of the offset still left. */
  private advanceRollout(
    r: NonNullable<GoliathView["rollout"]>,
    dtMs: number,
  ): number {
    r.t += dtMs;
    const left = 1 - Ease.sineInOut(clamp01(r.t / r.dur));
    if (r.t >= r.dur) this.rollout = null;
    return left;
  }

  /** The torso tracks its target while it fights, then settles back over the hips. Returns the twist against the hips. */
  private trackTarget(u: Unit, turnK: number, idle: boolean): number {
    const aimTarget = idle ? this.face : u.aim;
    this.aim += angleDelta(this.aim, aimTarget) * turnK * 0.5;
    return Math.max(-1.3, Math.min(1.3, angleDelta(this.face, this.aim)));
  }

  /** Anchoring and packing, from the sim's own timer. Returns how far through the mode it is. */
  private settleMode(
    g: NonNullable<Unit["goliath"]>,
    tickFrac: number,
    sec: number,
  ): number {
    if (g.mode !== this.mode) {
      if (g.mode === "packing")
        this.packFrom = {
          lower: this.lower,
          spikes: this.spikes,
          unfold: this.unfold,
        };
      this.mode = g.mode;
      this.modeK = 0;
    }
    if (g.mode === "anchoring" || g.mode === "packing") {
      const total = Math.round(
        (g.mode === "anchoring" ? GOLIATH.anchorTime : GOLIATH.packTime) *
          TICK_RATE,
      );
      this.modeK = Math.max(
        this.modeK,
        clamp01(1 - (g.modeTicks + tickFrac) / total),
      );
    }
    const target = legTargets(g.mode, this.modeK, this.packFrom);
    const ease = 1 - Math.exp(-sec * 10);
    this.lower += (target.lower - this.lower) * ease;
    this.spikes += (target.spikes - this.spikes) * ease;
    this.unfold += (target.unfold - this.unfold) * ease;
    this.ringFlash = Math.max(0, this.ringFlash - sec * 0.8);
    return this.modeK;
  }

  /** Limp cannons and sagging pods; a reboot brings each back as you watch. */
  private easeWeaponLooks(u: Unit, tickFrac: number, sec: number): void {
    const W = u.goliath!.weapons;
    const cr = rebooted(u, "cannons", tickFrac);
    const droopT = W.cannons.online
      ? 0
      : cr >= 0
        ? 1 - smoothstep(0.25, 1, cr)
        : 1;
    this.droop += (droopT - this.droop) * (1 - Math.exp(-sec * 4));
    const mr = rebooted(u, "mortars", tickFrac);
    const podsT = W.mortars.online
      ? 0
      : mr >= 0
        ? lerp(-0.45, 0, mr) + 0.3 * Math.sin(mr * Math.PI * 4)
        : -0.45;
    this.pods +=
      (podsT - this.pods) * (1 - Math.exp(-sec * (mr >= 0 ? 12 : 4)));
  }

  /** The eye: dark when the laser is down, flickering back as it reboots, and dark until a fresh Goliath has rolled out. */
  private eyeLight(
    u: Unit,
    tickFrac: number,
    dtMs: number,
    visible: boolean,
  ): number {
    const laser = u.goliath!.weapons.laser;
    const lr = rebooted(u, "laser", tickFrac);
    // (lit more of the time as it reboots)
    let eye = laser.online
      ? 1
      : lr >= 0
        ? (this.time * 0.011 + Math.sin(this.time * 0.037)) % 1 < lr * lr
          ? 1
          : 0
        : 0;
    if (this.boot >= 0) {
      this.boot += dtMs;
      if (this.boot < 650) eye = 0;
      else if (this.boot - dtMs < 650 && visible) this.lightEye();
      if (this.boot > 1500) this.boot = -1;
    }
    return eye;
  }

  /** Rolled out: its eye lights up. */
  private lightEye(): void {
    const p = p3(this.rig.muzzle("eye", tmp));
    this.host.fx.flash(p, 0.9, 0xffc070, 1);
    this.host.fx.sound("rollout", this.gx, this.gy);
  }

  /** The lift: up off the ground on its cables, down again, or dropped. */
  private liftBody(carrying: boolean, sec: number, visible: boolean): void {
    if (!this.dropping) {
      const target = carrying ? LIFT_H : 0;
      this.hangH +=
        (target - this.hangH) *
        (1 - Math.exp(-sec * (target > this.hangH ? 1.8 : 2.4)));
      return;
    }
    this.vy -= 9.8 * sec;
    this.hangH += this.vy * sec;
    if (this.hangH > 0) return;
    this.hangH = 0;
    this.dropping = false;
    if (visible) this.landed();
  }

  /** Place it on the ground (tilted to it), or hanging. */
  private settleOnGround(
    gx: number,
    gy: number,
    sec: number,
    hang: number,
  ): void {
    const t = this.host.v.terrain;
    const fx = Math.sin(this.face);
    const fz = -Math.cos(this.face);
    const L = 0.7;
    const pitchT =
      Math.atan2(
        t.groundAt(gx + fx * L, gy + fz * L) -
          t.groundAt(gx - fx * L, gy - fz * L),
        L * 2,
      ) * 0.6;
    this.pitch += (pitchT - this.pitch) * (1 - Math.exp(-sec * 6));
    // (stepping down off the cradle)
    const step = this.rollout
      ? this.rollout.dh * (1 - smoothstep(0, 900, this.rollout.t))
      : 0;
    this.bh = t.groundAt(gx, gy) + this.hangH + step;
    this.place(gx, gy);
    this.rig.j.body.rotation.set(
      Math.sin(this.time / 900) * 0.03 * hang,
      0,
      Math.sin(this.time / 700) * 0.04 * hang,
    );
  }

  /** Hand the rig this frame's pose. */
  private poseRig(
    dtMs: number,
    speed: number,
    twist: number,
    hang: number,
    idle: boolean,
  ): void {
    const pose = this.pose;
    pose.dt = dtMs;
    pose.speed = hang > 0.5 ? 0 : speed;
    pose.lower = this.lower;
    pose.spikes = this.spikes;
    pose.unfold = this.unfold;
    pose.yaw = -twist;
    pose.pitch = this.pitch;
    pose.droop = this.droop;
    pose.pods = this.pods;
    pose.eye = this.eye;
    pose.hang = hang;
    pose.crane = Math.sin(this.time / 2600) * 0.6;
    pose.look =
      (1 - Math.min(1, speed)) *
      0.35 *
      Math.sin(this.time / 1900) *
      (idle ? 1 : 0);
    pose.ground = this.ground;
    this.rig.update(pose);
  }

  /** One-shots and steam while it anchors or packs up. */
  private anchorEffects(
    g: NonNullable<Unit["goliath"]>,
    k: number,
    spikesBefore: number,
    dtMs: number,
  ): void {
    const fxs = this.host.fx;
    if (g.mode === "anchoring" && spikesBefore < 0.88 && this.spikes >= 0.88)
      this.spikesIn();
    if (g.mode === "packing" && spikesBefore > 0.55 && this.spikes <= 0.55) {
      // spikes wrenched free
      for (const r of RODS) {
        const p = this.rig.point(r, [0, -0.7, 0], tmp);
        fxs.kick(p.x, p.z, 1);
      }
      fxs.sound("stomp", this.gx, this.gy, 0.6);
    }
    // steam off the hydraulics as it settles and rises
    const hydraulics =
      (g.mode === "anchoring" && k < 0.45) || g.mode === "packing";
    this.steamT -= dtMs;
    if (!hydraulics || this.steamT > 0) return;
    this.steamT =
      g.mode === "packing"
        ? 110 + Math.random() * 90
        : 220 + Math.random() * 120;
    const j = Math.random() < 0.5 ? "thighL" : "thighR";
    fxs.steam(p3(this.rig.point(j, [0, 0.12, 0.18], tmp)), 1);
    if (g.mode === "packing" && Math.random() < 0.4)
      fxs.steam(
        p3(this.rig.point("torso", [Math.random() - 0.5, 0.55, 0.5], tmp)),
        1,
      );
  }

  /** A smoking shoulder (mortars down), sparks off limp arms and a dead eye; burning when near death. */
  private damageEffects(u: Unit, dtMs: number): void {
    const W = u.goliath!.weapons;
    const fxs = this.host.fx;
    this.smokeT -= dtMs;
    if (!W.mortars.online && this.smokeT <= 0) {
      const share = u.hp / UNITS.goliath.hp;
      this.smokeT = share < 0.25 ? 120 : 220;
      const pod = Math.random() < 0.5 ? "podL" : "podR";
      fxs.buildingSmoke(
        p3(this.rig.point(pod, [0, 0.3, 0.1], tmp)),
        share < 0.25,
        true,
      );
    }
    this.sparkT -= dtMs;
    if (this.sparkT > 0 || (W.cannons.online && W.laser.online)) return;
    this.sparkT = 500 + Math.random() * 700;
    const gun: GoliathGun =
      !W.laser.online && (W.cannons.online || Math.random() < 0.4)
        ? "eye"
        : Math.random() < 0.5
          ? "cannonL"
          : "cannonR";
    fxs.sparks(
      p3(
        gun === "eye"
          ? this.rig.muzzle("eye", tmp)
          : this.rig.point(gun, [0, 0, 0.05], tmp),
      ),
      3,
    );
  }

  /** Root at the rendered point, turned to its facing. */
  private place(gx: number, gy: number): void {
    this.rig.root.position.set(gx, this.bh, gy);
    this.rig.root.rotation.set(0, -this.face, 0);
  }

  /** Its spikes bite: a thump, dirt thrown out at each, a small shake. */
  private spikesIn(): void {
    const fx = this.host.fx;
    for (const r of RODS) {
      const p = this.rig.point(r, [0, -0.75, 0], tmp);
      fx.kick(p.x, p.z, 2);
      fx.dust(p.x, p.z, 1);
    }
    fx.sound("anchor", this.gx, this.gy);
    const rig = this.host.v.rig;
    if (rig.onScreen(this.gx, this.gy, 40)) rig.shake(150, 0.003);
  }

  /** Dropped off its lift onto land: a heavy landing. */
  private landed(): void {
    const fx = this.host.fx;
    fx.slam(this.gx, this.gy, 2);
    fx.sound("topple", this.gx, this.gy, 0.7);
    const rig = this.host.v.rig;
    if (rig.onScreen(this.gx, this.gy, 40)) rig.shake(260, 0.006);
  }

  // --------------------------------------------------------------- death ---

  /** It was destroyed: begin the topple (call updateFall every frame until it says it's done). */
  startFall(): void {
    if (this.fall) return;
    this.fall = new Topple(this.host, this.rig, this.pose, this.face);
    this.cables.hide();
    if (this.hangH > 0.05) this.dropping = true;
  }

  /** Topple and sink: true once it has gone (remove and dispose it then). */
  updateFall(dtMs: number): boolean {
    const f = this.fall!;
    // still dropping off a lift: down it comes first
    if (this.dropping) {
      const sec = dtMs / 1000;
      this.vy -= 9.8 * sec;
      this.hangH = Math.max(0, this.hangH + this.vy * sec);
      if (this.hangH <= 0) {
        this.dropping = false;
        f.touchdown(this.gx, this.gy, this.visible);
      }
      this.bh = this.host.v.terrain.groundAt(this.gx, this.gy) + this.hangH;
      this.place(this.gx, this.gy);
      f.hang(dtMs);
      return false;
    }
    return f.step(dtMs, this.gx, this.gy, this.visible);
  }

  /** Its rings on the ground (see marks.ts); none in love or while it topples. */
  marks(g: GroundGfx, u: Unit, selected: boolean, ours: boolean): void {
    const goliath = u.goliath;
    // (in love, nothing of the fight or the dig: no rings, no progress arc)
    if (!goliath || this.fall || this.script) return;
    drawMarks(
      g,
      {
        x: this.gx,
        y: this.gy,
        faction: this.faction,
        lower: this.lower,
        spikes: this.spikes,
        ringFlash: this.ringFlash,
        reach: this.reach,
        mode: goliath.mode,
        modeK: this.modeK,
        time: this.time,
        surface: this.host.v.terrain.surfaceAt(this.gx, this.gy),
      },
      selected,
      ours,
    );
  }

  dispose(): void {
    this.cables.dispose();
  }
}
