// fallow-ignore-file unused-class-member
import { TICK_RATE, UNITS } from "@/sim/balance";
import { isStunned } from "@/sim/stun";
import { rulesOf } from "@/sim/rules";
import type { Building } from "@/sim/types";
import { clearOfFog } from "../../three/materials";
import { unitScale, type ModelInstance } from "../../three/models";
import { Ease } from "../../three/tween";
import type { GoliathHost } from "./host";
import { clamp01, lerp } from "@/core/ease";

/**
 * A Gantry shows its build to both sides, stage by stage (three/goliath.ts
 * GANTRY_STAGES): legs bolted to the cradle under welding sparks, the hips and
 * torso frame with the crane lowering armour plates in, the arm cannons and
 * mortars mounted, then the head (eye dark) and team panels with steam venting
 * and beacons blinking — and the scaffold arms swing clear as the finished
 * Goliath walks off the cradle.
 */

/** The crane's stops: the plate rack and over the cradle (slew from the mast, trolley out along the jib, hook drop). */
const RACK = {
  slew: Math.atan2(0.35, 0.4),
  r: Math.hypot(0.35, 0.4),
  drop: 3.36,
};
const MECH = { slew: Math.atan2(1.3, -0.77), r: Math.hypot(1.3, 0.77) };
/** The cradle's deck and the crane's jib above the pad (tiles), and the top of the half-built mech at each stage (model units). */
const CRADLE_H = 0.285;
const JIB_H = 3.84;
const STAGE_TOP = [1.3, 2.2, 2.45, 2.55];
/** The welding arms' clear swing (rad). */
const ARMS_CLEAR = 1.45;
/** Rollout beats (ms): arms swing clear, hold while it walks off, swing back. */
const ROLL_OPEN = 700;
const ROLL_HOLD = 3200;
const ROLL_CLOSE = 1300;

/**
 * A Gantry: its build stages, crane and welding, lights and steam (both
 * sides see it: the enemy always does).
 */
export class GantryView {
  /** Build progress shown (0–1, never backward within a build) and which build it was. */
  private k = 0;
  private head: object | null = null;
  private stage = -1;
  /** Its own clock for the crane and the welding: stopped while it's EMP'd or the game is paused. */
  private work = 0;
  /** ms since a Goliath rolled out (-1: none). */
  private roll = -1;
  private weldT = 0;
  private steamT = 0;
  private craneOut = 0;
  private plateOn = false;
  /** Shown once already (a stage first seen mid-build goes up without a shower). */
  private shown = false;

  constructor(
    private host: GoliathHost,
    private m: ModelInstance,
    private b: Building,
    private cx: number,
    private cy: number,
    private base: number,
  ) {
    clearOfFog(m.root);
    m.parts.jib!.rotation.order = "YXZ";
    this.show(-1);
  }

  /** Where a Goliath stands on the cradle (tiles, height on the deck). */
  get cradle(): { x: number; y: number; h: number } {
    return { x: this.cx, y: this.cy, h: this.base + CRADLE_H };
  }

  /** A Goliath just walked off it. */
  rollout(): void {
    this.roll = 0;
    this.show(-1);
  }

  /** Show the half-built mech of stage `i` (-1: an empty cradle). */
  private show(i: number): void {
    for (let s = 0; s < 4; s++) {
      const p = this.m.parts[`stage${s}`];
      if (p) p.visible = s === i;
    }
    this.stage = i;
  }

  update(b: Building, dtMs: number, alpha: number, visible: boolean): void {
    const stunned = isStunned(this.host.world, b.id);
    if (!stunned) this.work += dtMs;
    const building = this.track(b, alpha, stunned);
    const stage = building ? Math.min(3, Math.floor(this.k * 4)) : -1;
    if (stage !== this.stage) this.restage(stage, visible && !stunned);
    this.shown = true;
    const open = this.unroll(dtMs);
    const working = building && stage <= 2;
    this.poseArms(open, working);
    this.light(building, stage);
    this.workCrane(working, stage, dtMs, visible);
    if (!visible || dtMs <= 0 || stunned) return;
    if (working) this.spark(dtMs);
    if (building && stage === 3) this.vent(dtMs);
  }

  /** Follow the Goliath build at the frame's fraction of a tick (held still while it's EMP'd); false when none is building. */
  private track(b: Building, alpha: number, stunned: boolean): boolean {
    const head = b.queue[0];
    if (head?.kind !== "goliath") {
      this.head = null;
      return false;
    }
    if (head !== this.head) {
      this.head = head;
      this.k = 0;
    }
    const total = UNITS.goliath.buildTime * TICK_RATE;
    const ahead = stunned
      ? 0
      : rulesOf(this.host.world).buildSpeed * (1 - alpha);
    this.k = Math.max(this.k, clamp01(1 - (head.remaining + ahead) / total));
    return true;
  }

  /** Move to stage `i`; a stage goes on in a shower of sparks when it's seen to. */
  private restage(i: number, seen: boolean): void {
    const fresh = i > this.stage && i >= 0 && this.shown;
    this.show(i);
    if (fresh && seen) for (let n = 0; n < 4; n++) this.weld(true);
  }

  /** Advance the rollout clock; how far the arms swing clear (0–1). */
  private unroll(dtMs: number): number {
    if (this.roll < 0) return 0;
    this.roll += dtMs;
    const open = rollOpen(this.roll);
    if (this.roll > ROLL_HOLD + ROLL_CLOSE) this.roll = -1;
    return open;
  }

  /** The welding arms: swung clear for a rollout, nodding while the early stages go up. */
  private poseArms(open: number, working: boolean): void {
    const P = this.m.parts;
    const nod = working ? Math.sin(this.work / 700) * 0.12 : 0;
    P.armL!.rotation.y = open * ARMS_CLEAR + nod;
    P.armR!.rotation.y = open * ARMS_CLEAR - nod;
  }

  /** Floor lights on while it works; beacons blink while it's finishing. */
  private light(building: boolean, stage: number): void {
    const P = this.m.parts;
    const lit = building || this.roll >= 0;
    P.lightsOn!.visible = lit;
    P.lightsOff!.visible = !lit;
    P.blink!.visible =
      (building && stage === 3 && this.work % 900 < 450) ||
      (this.roll >= 0 && this.roll % 500 < 250);
  }

  /** The crane: folded up when idle, working the plates from the rack to the cradle while it builds. */
  private workCrane(
    working: boolean,
    stage: number,
    dtMs: number,
    visible: boolean,
  ): void {
    const P = this.m.parts;
    this.craneOut +=
      ((working ? 1 : 0) - this.craneOut) *
      (1 - Math.exp(-(dtMs / 1000) * 1.5));
    const c = (this.work / 6000) % 1;
    const toMech = towardMech(c);
    const r = lerp(RACK.r, MECH.r, toMech);
    // (the plate comes down just over the top of what's built so far)
    const mechTop =
      CRADLE_H + unitScale("goliath") * STAGE_TOP[Math.max(0, stage)]!;
    const dropTo = lerp(RACK.drop, JIB_H - mechTop - 0.35, toMech);
    const drop = lerp(0.4, dropTo, hookDip(c) * 0.85 + 0.15);
    // (parked, the jib lies along the east tower; working, it slews out over the pad)
    P.jib!.rotation.set(
      0.03 * (1 - this.craneOut),
      lerp(Math.PI, lerp(RACK.slew, MECH.slew, toMech), this.craneOut),
      0,
    );
    const hookOut = this.craneOut > 0.85;
    P.cable!.visible = P.hook!.visible = hookOut;
    P.cable!.position.set(0, 0, -r);
    P.cable!.scale.set(1, drop, 1);
    P.hook!.position.set(0, -drop, -r);
    const carrying = hookOut && c > 0.15 && c < 0.75;
    P.plate!.visible = carrying;
    // the plate goes on: a flash of welding where it fits
    if (this.plateOn && !carrying && c >= 0.7 && visible) this.weld(true);
    this.plateOn = carrying;
  }

  /** Welding sparks on the mech while the early stages go up. */
  private spark(dtMs: number): void {
    this.weldT -= dtMs;
    if (this.weldT > 0) return;
    this.weldT = 110 + Math.random() * 220;
    this.weld(false);
  }

  /** Steam venting while it's finishing. */
  private vent(dtMs: number): void {
    this.steamT -= dtMs;
    if (this.steamT > 0) return;
    this.steamT = 160 + Math.random() * 200;
    const s = unitScale("goliath");
    const sx = (Math.random() < 0.5 ? -0.45 : 0.45) * s;
    this.host.fx.steam(
      {
        x: this.cx + sx,
        y: this.cy + 0.3 * (this.b.faction === "red" ? 1 : -1),
        h: this.base + CRADLE_H + 1.9 * s,
      },
      1,
    );
  }

  /** A welding arc somewhere on the mech as far as it's built (`loud`: a bigger shower, a hiss). */
  private weld(loud: boolean): void {
    const s = unitScale("goliath");
    const top = STAGE_TOP[Math.max(0, this.stage)]! * 0.9;
    const h = this.base + CRADLE_H + (0.2 + Math.random() * (top - 0.2)) * s;
    const side = Math.random() < 0.5 ? -1 : 1;
    const p = {
      x: this.cx + side * (0.25 + Math.random() * 0.4) * s,
      y: this.cy + (Math.random() - 0.5) * 0.5 * s,
      h,
    };
    this.host.fx.weld(p, loud ? 9 : 4);
    if (loud || Math.random() < 0.15)
      this.host.fx.sound("weld", p.x, p.y, loud ? 0.7 : 0.4);
  }
}

/** How far the arms stand clear `r` ms into a rollout: swing open, hold while it walks off, swing back. */
function rollOpen(r: number): number {
  if (r < ROLL_OPEN) return Ease.sineInOut(r / ROLL_OPEN);
  if (r < ROLL_HOLD) return 1;
  return 1 - Ease.sineInOut(clamp01((r - ROLL_HOLD) / ROLL_CLOSE));
}

/**
 * Where the crane is between the rack (0) and the cradle (1) at point `c` of
 * its cycle: out to the rack and down, up with a plate, over the cradle, down
 * onto the mech, up empty.
 */
function towardMech(c: number): number {
  if (c < 0.3) return 0;
  if (c < 0.55) return Ease.sineInOut((c - 0.3) / 0.25);
  if (c < 0.85) return 1;
  return 1 - Ease.sineInOut((c - 0.85) / 0.15);
}

/** How far the hook is down at point `c` of the cycle: at the rack, then over the mech. */
function hookDip(c: number): number {
  if (c < 0.3) return Math.sin((c / 0.3) * Math.PI);
  if (c >= 0.55 && c < 0.85) return Math.sin(((c - 0.55) / 0.3) * Math.PI);
  return 0;
}
