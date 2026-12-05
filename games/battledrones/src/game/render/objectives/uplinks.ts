import * as THREE from "three";
import { OBJECTIVES } from "../../../sim/balance";
import { uplinkBar } from "../../../sim/objectives";
import type { FxEvent, Uplink } from "../../../sim/types";
import { sfx } from "../../../core/audio";
import { discMat } from "../../three/materials";
import { instance, uplinkDef, type ModelInstance } from "../../three/models";
import { announceFlip } from "./announcements";
import type { ObjectiveEnv } from "./env";
import { GOLD, NEUTRAL, OWNER_COLOUR, RING_DARK, discGeo } from "./look";

/** Milliseconds between two warnings about the same Uplink. */
const ALERT_GAP = 20000;

export interface UplinkView {
  l: Uplink;
  m: ModelInstance;
  glow: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
  h: number;
  spin: number;
  /** Seconds left of the capture flash. */
  flash: number;
  lastAlert: number;
  /** Island relay: was it crewed last frame (to warn when its garrison is gone)? */
  crewed: boolean;
}

/** The Uplink relays: a platform with a turning dish, a glow, a capture zone ring and a capture bar. */
export class UplinkViews {
  readonly views: UplinkView[];
  /** Scratch points for a drop chevron. */
  private chev = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];

  constructor(private env: ObjectiveEnv) {
    this.views = env.world.objectives.uplinks.map((l) => this.make(l));
  }

  private make(l: Uplink): UplinkView {
    // (on the surface: a relay on a bridge stands on the deck, not the riverbed under it)
    const h = this.env.v.terrain.surfaceAt(l.x, l.y);
    const m = instance(uplinkDef());
    m.root.position.set(l.x, h, l.y);
    const glowMat = discMat(NEUTRAL, 0);
    const glow = new THREE.Mesh(discGeo, glowMat);
    glow.position.set(l.x, h + 0.2, l.y);
    glow.scale.setScalar(3.2);
    glow.renderOrder = 3;
    this.env.group.add(m.root, glow);
    return {
      l,
      m,
      glow,
      glowMat,
      h,
      spin: (l.id * 1.7) % (Math.PI * 2),
      flash: 0,
      lastAlert: -1e9,
      crewed: false,
    };
  }

  /** The world was replaced: follow its new Uplink objects. */
  resync(): void {
    for (const v of this.views) {
      const l = this.env.world.objectives.uplinks.find((u) => u.id === v.l.id);
      if (l) v.l = l;
      v.flash = 0;
    }
  }

  flipped(ev: Extract<FxEvent, { type: "uplinkFlip" }>): void {
    const v = this.views.find((u) => u.l.id === ev.id);
    if (v) v.flash = 1;
    const { fx } = this.env;
    fx.pulse(ev.x, ev.y, ev.owner ? OWNER_COLOUR[ev.owner] : NEUTRAL, 2.6);
    fx.pulse(ev.x, ev.y, 0xffffff, 1.4);
    announceFlip(this.env, ev, v?.l);
  }

  /** The enemy started pushing one of ours back: warn (once per push, throttled). */
  contested(ev: Extract<FxEvent, { type: "uplinkContest" }>): void {
    const { opts, time } = this.env;
    if (
      opts.spectator ||
      ev.owner !== opts.player ||
      ev.faction === opts.player
    )
      return;
    const v = this.views.find((u) => u.l.id === ev.id);
    if (!v || time - v.lastAlert < ALERT_GAP) return;
    v.lastAlert = time;
    opts.ping(ev.x, ev.y);
    if (this.env.onScreen(ev.x, ev.y)) return;
    sfx.play("alert", 0.7);
    opts.alert("Uplink under attack!", ev.x, ev.y);
  }

  draw(dt: number): void {
    for (const v of this.views) this.drawOne(v, dt);
  }

  private drawOne(v: UplinkView, dt: number): void {
    const { opts, time } = this.env;
    const l = v.l;
    const { x, y } = l;
    // Uncharted: an Uplink nobody has scouted isn't on the map yet (tower, glow and rings would show through the shroud)
    const charted = !opts.charted || opts.charted(x, y);
    v.m.root.visible = v.glow.visible = charted;
    if (!charted) return;
    const seen = opts.visibleAt(x, y);
    // an island relay with no troops on it is held but silent: dimmed, its dish barely turning
    // (the enemy's only while we can see it)
    const idle =
      !!(l.infantryOnly && l.owner && !l.crewed) &&
      (opts.spectator || l.owner === opts.player || seen);
    this.watchCrew(v);
    const breathe = 0.5 + 0.5 * Math.sin(time * 0.003 + l.id);
    this.animateDish(v, dt, idle, breathe);
    const k = seen ? 1 : 0.7;
    const col = l.owner ? OWNER_COLOUR[l.owner] : NEUTRAL;
    this.drawZone(l, col, k, idle, seen && !!l.owner, breathe);
    this.drawCaptureBar(v, k);
    if (v.flash > 0)
      this.env.v.over
        .lineStyle(5, 0xffffff, v.flash * 0.8, 0.5)
        .strokeCircle(x, y, OBJECTIVES.uplink.radius * (1.15 - 0.15 * v.flash));
  }

  /** The dish idles on a slow scan, turns for its owner and spins up while being captured; the glow breathes. */
  private animateDish(
    v: UplinkView,
    dt: number,
    idle: boolean,
    breathe: number,
  ): void {
    const { time } = this.env;
    const l = v.l;
    const owner = l.owner;
    const rate = l.pushing ? 2.6 : owner ? (idle ? 0.15 : 0.7) : 0;
    v.spin =
      rate > 0 ? v.spin + rate * dt : Math.sin(time * 0.0004 + l.id) * 0.9;
    if (v.m.turret) v.m.turret.rotation.y = -v.spin;
    v.flash = Math.max(0, v.flash - dt * 1.2);
    v.glowMat.color.setHex(owner ? OWNER_COLOUR[owner] : NEUTRAL);
    v.glowMat.opacity =
      owner && !idle
        ? 0.28 + 0.14 * breathe + 0.5 * v.flash
        : 0.08 + 0.4 * v.flash;
    v.glow.scale.setScalar(3.2 + v.flash * 2);
  }

  /**
   * The capture zone: a dashed ring in the owner's colour, turning while
   * contested (an island relay, infantry only: long dashes with a dotted
   * inner ring), tinted inside while held and in sight.
   */
  private drawZone(
    l: Uplink,
    col: number,
    k: number,
    idle: boolean,
    held: boolean,
    breathe: number,
  ): void {
    const { x, y, owner } = l;
    const g = this.env.v.over;
    const R = OBJECTIVES.uplink.radius;
    const dashes = l.infantryOnly ? 12 : 28;
    const turn = l.pushing || l.contested ? this.env.time * 0.0009 : 0;
    g.lineStyle(
      owner ? 2.2 : 1.6,
      col,
      (owner ? (idle ? 0.45 : 0.75) : 0.55) * k,
    );
    for (let i = 0; i < dashes; i += 2) {
      const a0 = (i / dashes) * Math.PI * 2 + turn;
      g.arc(x, y, R, a0, a0 + (Math.PI * 2) / dashes);
    }
    if (l.infantryOnly) {
      g.fillStyle(col, (owner ? 0.7 : 0.5) * k);
      const dot = this.env.px(x, y, 1.6);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 - turn;
        g.fillCircle(
          x + Math.cos(a) * (R - 0.3),
          y + Math.sin(a) * (R - 0.3),
          dot,
        );
      }
    }
    if (held && !idle)
      g.fillStyle(col, 0.05 + 0.03 * breathe).fillCircle(x, y, R);
    // a loaded Condor selected: gold chevrons close in on every island relay its troops could take
    if (
      l.infantryOnly &&
      !(owner === this.env.opts.player && l.crewed) &&
      this.env.opts.dropReady?.()
    )
      this.dropMarks(x, y, R);
  }

  /**
   * The capture bar: a ring around the platform in the colour of whoever's
   * bar it is (a duel's signed progress, a free-for-all's `bar`: uplinkBar),
   * on a dark track notched into quarters like the health bars' segments.
   * A contested relay gets an orange pulse ring around it.
   */
  private drawCaptureBar(v: UplinkView, k: number): void {
    const { time } = this.env;
    const l = v.l;
    const { x, y } = l;
    const g = this.env.v.over;
    const ar = 1.38;
    const bar = uplinkBar(l);
    const p = bar.fill / 100;
    const bh = v.h + 0.2;
    g.lineStyle(8, RING_DARK, 0.62 * k, 0).strokeCircle(x, y, ar, bh);
    const a0 = -Math.PI / 2;
    const a1 = a0 + Math.PI * 2 * p;
    if (bar.side && p > 0.001)
      g.lineStyle(5, OWNER_COLOUR[bar.side], 0.95 * k, 0).arc(
        x,
        y,
        ar,
        a0,
        a1,
        bh + 0.005,
      );
    const notch = this.env.px(x, y, 4.5);
    g.lineStyle(1.5, RING_DARK, 0.8 * k, 0);
    for (let i = 0; i < 4; i++) {
      const a = a0 + (i * Math.PI) / 2;
      const cx = Math.cos(a);
      const cy = Math.sin(a);
      g.lineBetween(
        x + cx * (ar - notch),
        y + cy * (ar - notch),
        x + cx * (ar + notch),
        y + cy * (ar + notch),
        bh + 0.01,
      );
    }
    if (bar.side && p > 0.001 && p < 0.999) {
      // a bright tip on the leading edge, pulsing while it moves
      const tip = l.pushing ? 4.5 + 1.5 * Math.sin(time * 0.02) : 3.5;
      g.fillStyle(0xffffff, (l.pushing ? 0.95 : 0.7) * k).fillCircle(
        x + Math.cos(a1) * ar,
        y + Math.sin(a1) * ar,
        this.env.px(x, y, tip),
        bh + 0.015,
      );
    }
    if (l.contested) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 0.012);
      g.lineStyle(3, 0xffa040, (0.4 + 0.5 * pulse) * k).strokeCircle(
        x,
        y,
        ar + this.env.px(x, y, 8),
        bh,
      );
    }
  }

  /** Pulsing gold chevrons round an island relay: "tap here to drop your troops". */
  private dropMarks(x: number, y: number, R: number): void {
    const g = this.env.v.over;
    const pulse = 0.5 + 0.5 * Math.sin(this.env.time * 0.008);
    g.lineStyle(3, GOLD, 0.6 + 0.35 * pulse);
    const ch = this.chev;
    const px = (css: number) => this.env.px(x, y, css);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      const d0 = R + px(3 + 4 * pulse);
      const d1 = d0 + px(9);
      const s = px(8);
      ch[0]!.x = x + ux * d1 - uy * s;
      ch[0]!.y = y + uy * d1 + ux * s;
      ch[1]!.x = x + ux * d0;
      ch[1]!.y = y + uy * d0;
      ch[2]!.x = x + ux * d1 + uy * s;
      ch[2]!.y = y + uy * d1 - ux * s;
      g.strokePoints(ch);
    }
  }

  /** Our island relay just lost its last trooper: it stops paying, so say so (throttled). */
  private watchCrew(v: UplinkView): void {
    const { opts, time } = this.env;
    const l = v.l;
    if (!l.infantryOnly) return;
    const crewed = !!l.crewed && l.owner === opts.player;
    if (
      v.crewed &&
      !crewed &&
      l.owner === opts.player &&
      !opts.spectator &&
      time - v.lastAlert > ALERT_GAP
    ) {
      v.lastAlert = time;
      opts.ping(l.x, l.y);
      opts.alert(
        "📡 Uplink unmanned: it pays nothing until troops land",
        l.x,
        l.y,
      );
    }
    v.crewed = crewed;
  }
}
