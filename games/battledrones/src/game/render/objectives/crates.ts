import * as THREE from "three";
import { OBJECTIVES } from "../../../sim/balance";
import { CRATE_NAMES } from "../../../sim/objectives";
import type { Crate, CrateReward, FxEvent } from "../../../sim/types";
import { discMat, glowMat } from "../../three/materials";
import {
  chuteGeometry,
  crateDef,
  instance,
  modelMesh,
  type ModelInstance,
} from "../../three/models";
import { Ease } from "../../three/tween";
import { announceDrop } from "./announcements";
import { beamTexture, pillarGeo } from "./beam";
import type { ObjectiveEnv } from "./env";
import { FALL, FALL_H, GOLD, TEAM_CSS, RING_DARK, discGeo } from "./look";

interface CrateView {
  c: Crate;
  crate: ModelInstance;
  chute: THREE.Mesh;
  glow: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
  pillar: THREE.Mesh;
  pillarMat: THREE.MeshBasicMaterial;
  h: number;
  landed: boolean;
}

/**
 * Supply crates: a gold light pillar and landing marker the moment one is
 * announced, a striped parachute bringing it down, then a glinting crate with
 * a burn-out timer, and the claim pop.
 */
export class CrateViews {
  private crates = new Map<number, CrateView>();
  private announced = new Set<number>();
  /** Scratch points for a landing chevron and the fogged crate's diamond. */
  private chev = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  private diamond = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];

  constructor(private env: ObjectiveEnv) {}

  // ------------------------------------------------------------- events ---

  incoming(ev: Extract<FxEvent, { type: "crateIncoming" }>): void {
    const c = this.env.world.objectives.crates.find((k) => k.id === ev.id);
    if (!c) return;
    this.add(c);
    if (this.announced.has(ev.drop)) return;
    this.announced.add(ev.drop);
    announceDrop(this.env, ev, c);
  }

  landed(id: number): void {
    const v = this.crates.get(id);
    if (v) this.land(v);
  }

  /** Nobody took it in time: it sinks and fades. */
  expired(ev: Extract<FxEvent, { type: "crateExpired" }>): void {
    const v = this.crates.get(ev.id);
    if (!v) return;
    this.crates.delete(ev.id);
    this.env.fx.dust(ev.x, ev.y, 2);
    this.env.group.remove(v.pillar, v.chute);
    const root = v.crate.root;
    const y0 = root.position.y;
    const g0 = v.glowMat.opacity;
    this.env.v.tweens.add({
      dur: 700,
      update: (k) => {
        root.position.y = y0 - k * 0.5;
        v.glowMat.opacity = g0 * (1 - k);
      },
      done: () => this.dispose(v),
    });
  }

  claimed(ev: Extract<FxEvent, { type: "crateClaimed" }>): void {
    const { opts, fx } = this.env;
    const { x, y } = ev;
    const v = this.crates.get(ev.id);
    if (v) {
      this.crates.delete(ev.id);
      this.popAway(v);
    }
    const mine = this.env.friendly(ev.faction) && !opts.spectator;
    const ours = mine || opts.spectator;
    fx.pulse(x, y, ours ? GOLD : 0xff8a7a, 1.8);
    this.env.sound("crate", x, y, mine ? 1 : 0.6, mine ? 0.35 : 0);
    const color = opts.spectator
      ? TEAM_CSS[ev.faction]
      : mine
        ? "#ffd66e"
        : "#ff9a8a";
    if (opts.visibleAt(x, y))
      this.floatLabel(
        x,
        y,
        rewardLabel(ev.reward, ev.amount, ev.scrap),
        color,
        ours ? 20 : 15,
      );
    for (const id of ev.unitIds) {
      const u = this.env.world.units.get(id);
      if (u && opts.seesUnit(u))
        fx.pulse(u.x, u.y, ev.reward === "repair" ? 0x7ef29b : GOLD, 0.9);
    }
    if (!opts.spectator) this.notifyClaim(ev, mine);
  }

  private notifyClaim(
    ev: Extract<FxEvent, { type: "crateClaimed" }>,
    mine: boolean,
  ): void {
    const { opts } = this.env;
    if (!mine)
      return opts.notify(
        `📦 Enemy grabbed a crate: ${CRATE_NAMES[ev.reward]}`,
        "bad",
      );
    if (this.env.onScreen(ev.x, ev.y)) return;
    const what =
      ev.scrap > 0 && ev.reward !== "scrap"
        ? `${CRATE_NAMES[ev.reward]} (+${Math.round(ev.scrap)} scrap)`
        : CRATE_NAMES[ev.reward];
    opts.notify(`📦 Crate secured: ${what}`, "good");
  }

  /** The claimed crate swells and fades where it stood. */
  private popAway(v: CrateView): void {
    this.env.group.remove(v.pillar, v.chute);
    const root = v.crate.root;
    root.visible = true;
    const g0 = v.glowMat.opacity;
    this.env.v.tweens.add({
      dur: 320,
      ease: Ease.quadOut,
      update: (k) => {
        root.scale.setScalar(1 + 0.6 * k);
        root.position.y = v.h + k * 0.6;
        v.glowMat.opacity = g0 * (1 - k);
        v.glow.scale.setScalar(1.6 + 2.4 * k);
      },
      done: () => this.dispose(v),
    });
  }

  /** Reward pop: a bold label that bounces up from the crate and drifts away. */
  private floatLabel(
    x: number,
    y: number,
    text: string,
    color: string,
    cssPx: number,
  ): void {
    const { v } = this.env;
    const l = v.screen.label({
      x,
      y,
      h: v.terrain.surfaceAt(x, y) + 0.7,
      text,
      size: cssPx,
      color,
      stroke: "#1b1306",
      scale: 0.6,
    });
    v.tweens.add({
      dur: 200,
      ease: Ease.backOut,
      update: (k) => (l.scale = 0.6 + 0.4 * k),
    });
    v.tweens.add({
      dur: 1000,
      delay: 1100,
      ease: Ease.quadIn,
      update: (k) => {
        l.dy = -cssPx * 1.8 * k;
        l.alpha = 1 - k;
      },
      done: () => v.screen.remove(l),
    });
  }

  // ------------------------------------------------------------- models ---

  /** A crate's models: in the air (hidden) under its pillar of light, until it lands. */
  private add(c: Crate): CrateView {
    const h = this.env.v.terrain.surfaceAt(c.x, c.y);
    const crate = instance(crateDef());
    crate.root.visible = false;
    const chute = modelMesh(chuteGeometry(), false);
    chute.visible = false;
    const gm = discMat(GOLD, 0);
    const glow = new THREE.Mesh(discGeo, gm);
    glow.position.set(c.x, h + 0.08, c.y);
    glow.scale.setScalar(1.6);
    glow.renderOrder = 3;
    const pm = glowMat(0xffffff, 0.3);
    pm.map = beamTexture();
    const pillar = new THREE.Mesh(pillarGeo, pm);
    pillar.position.set(c.x, h, c.y);
    pillar.scale.set(0.9, 14, 1);
    pillar.renderOrder = 8;
    this.env.group.add(crate.root, chute, glow, pillar);
    const v: CrateView = {
      c,
      crate,
      chute,
      glow,
      glowMat: gm,
      pillar,
      pillarMat: pm,
      h,
      landed: false,
    };
    this.crates.set(c.id, v);
    return v;
  }

  private dispose(v: CrateView): void {
    this.env.group.remove(v.crate.root, v.glow, v.chute, v.pillar);
    v.glowMat.dispose();
    v.pillarMat.dispose();
  }

  /** Put the crate on the ground, standing, and take its pillar away. */
  private setDown(v: CrateView): void {
    const { x, y } = v.c;
    v.landed = true;
    v.crate.root.visible = true;
    v.crate.root.position.set(x, v.h, y);
    v.crate.root.rotation.set(0, v.c.id * 0.7, 0);
    this.env.group.remove(v.pillar);
  }

  /**
   * The world was put back to a saved copy, or stepped ahead unseen (a
   * replay's seek): crates came and went with nobody watching. They are drawn
   * again as they now are, quietly (no dust, no banner).
   */
  resync(): void {
    this.destroy();
    for (const c of this.env.world.objectives.crates) {
      const v = this.add(c);
      if (this.env.world.tick >= c.landTick) this.setDown(v);
    }
  }

  destroy(): void {
    for (const v of this.crates.values()) this.dispose(v);
    this.crates.clear();
  }

  private land(v: CrateView): void {
    if (v.landed) return;
    const { x, y } = v.c;
    this.setDown(v);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.env.fx.dust(x + Math.cos(a) * 0.47, y + Math.sin(a) * 0.34);
    }
    this.env.fx.pulse(x, y, GOLD, 1.3);
    this.env.sound("pod", x, y, 0.45);
    // the canopy collapses and slides off on the breeze
    const chute = v.chute;
    chute.visible = true;
    const from = new THREE.Vector3(x, v.h + 0.45, y);
    this.env.v.tweens.add({
      dur: 900,
      ease: Ease.quadIn,
      update: (k) => {
        chute.position.set(
          from.x + k * 0.9,
          from.y - k * 0.35,
          from.z - k * 0.2,
        );
        chute.scale.set(1 - 0.3 * k, Math.max(0.05, 1 - k), 1 - 0.3 * k);
        chute.rotation.set(0, 0, k * 1.1);
      },
      done: () => (chute.visible = false),
    });
  }

  // ---------------------------------------------------------- per frame ---

  draw(alpha: number): void {
    const now = this.env.world.tick - 1 + alpha;
    for (const v of this.crates.values()) this.drawOne(v, now);
  }

  private drawOne(v: CrateView, now: number): void {
    const c = v.c;
    const left = c.landTick - now;
    const pulse = 0.5 + 0.5 * Math.sin(this.env.time * 0.008);
    if (!v.landed && left <= 0) this.land(v);
    if (!v.landed) this.drawAnnounced(v, left, pulse);
    else this.drawLanded(v, now, pulse);
  }

  /** Announced: a gold landing marker and a light pillar, both through the fog, and the canopy near the end. */
  private drawAnnounced(v: CrateView, left: number, pulse: number): void {
    const c = v.c;
    const { x, y } = c;
    const g = this.env.v.over;
    const k = Math.min(
      1,
      Math.max(0, 1 - left / (c.landTick - c.announcedTick)),
    );
    const r = 0.95 - 0.25 * k;
    g.fillStyle(GOLD, 0.08 + 0.08 * pulse).fillCircle(x, y, r);
    g.lineStyle(2.5, GOLD, 0.65 + 0.3 * pulse).strokeCircle(x, y, r);
    g.lineStyle(1.5, GOLD, 0.5).strokeCircle(x, y, r * (1.55 - 0.3 * pulse));
    this.drawChevrons(x, y, r, pulse);
    v.pillarMat.opacity = 0.6 + 0.25 * pulse;
    if (left <= FALL) this.drawDescent(v, left);
  }

  /** Four chevrons closing in on the landing spot. */
  private drawChevrons(x: number, y: number, r: number, pulse: number): void {
    const g = this.env.v.over;
    const px = (css: number) => this.env.px(x, y, css);
    const ch = this.chev;
    g.lineStyle(3, GOLD, 0.95);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      const d0 = r + px(5 + 3 * pulse);
      const d1 = d0 + px(8);
      const s = px(7);
      ch[0]!.x = x + ux * d1 - uy * s;
      ch[0]!.y = y + uy * d1 + ux * s;
      ch[1]!.x = x + ux * d0;
      ch[1]!.y = y + uy * d0;
      ch[2]!.x = x + ux * d1 + uy * s;
      ch[2]!.y = y + uy * d1 - ux * s;
      g.strokePoints(ch);
    }
  }

  /** The last couple of seconds: it comes down under a striped canopy, its shadow tightening. */
  private drawDescent(v: CrateView, left: number): void {
    const c = v.c;
    const { x, y } = c;
    const e = Math.min(1, Math.max(0, 1 - left / FALL));
    const hgt = (1 - e) * (1 - e * 0.35);
    const sway = Math.sin(this.env.time * 0.004 + c.id) * 0.2 * hgt;
    const height = v.h + FALL_H * hgt;
    this.env.v.over
      .fillStyle(0x000000, 0.12 + 0.3 * e)
      .fillEllipse(x + 0.1, y + 0.1, 0.5 + 0.8 * hgt, 0.5 + 0.8 * hgt);
    const root = v.crate.root;
    root.visible = true;
    root.position.set(x + sway * 0.4, height, y);
    root.rotation.set(sway * 0.4, c.id * 0.7, sway * 0.3);
    v.chute.visible = true;
    v.chute.position.set(x + sway * 0.4, height + 0.42, y);
    v.chute.rotation.set(sway * 0.3, 0, sway * 0.5);
    v.chute.scale.setScalar(1);
  }

  /** Landed: a warm glow, a blinking beacon, a burn-out ring and, out of sight, a diamond through the fog. */
  private drawLanded(v: CrateView, now: number, pulse: number): void {
    const c = v.c;
    const { x, y } = c;
    const g = this.env.v.over;
    const ttl = Math.min(
      1,
      Math.max(0, (c.expireTick - now) / (c.expireTick - c.landTick)),
    );
    const hurry = ttl < 10 / OBJECTIVES.drops.ttl;
    const blink = hurry ? 0.5 + 0.5 * Math.sin(this.env.time * 0.02) : pulse;
    v.glowMat.opacity = 0.32 + 0.25 * blink;
    v.glow.scale.setScalar(1.5 + 0.3 * blink);
    const rr = 0.78;
    g.lineStyle(6, RING_DARK, 0.6, 0).strokeCircle(x, y, rr);
    g.lineStyle(3.5, hurry ? 0xff7a4a : GOLD, 0.95, 0).arc(
      x,
      y,
      rr,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * ttl,
    );
    if (this.env.opts.visibleAt(x, y)) return;
    const d = this.env.px(x, y, 8 + 2 * blink);
    const pts = this.diamond;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      pts[i]!.x = x + Math.sin(a) * d;
      pts[i]!.y = y - Math.cos(a) * d;
    }
    g.fillStyle(GOLD, 0.85).fillPoints(pts, v.h + 0.6);
    g.lineStyle(1.5, 0x1b1306, 0.9, 0).strokePoints(pts, true, v.h + 0.6);
  }
}

/** The pop text for a claimed crate. */
function rewardLabel(
  reward: CrateReward,
  amount: number,
  scrap: number,
): string {
  const extra =
    scrap > 0 && reward !== "scrap" ? `  +${Math.round(scrap)}` : "";
  switch (reward) {
    case "scrap":
      return `+${Math.round(scrap)}`;
    case "veterans":
      return amount > 0 ? `VETERANS ×${amount}` : `+${Math.round(scrap)}`;
    case "repair":
      return amount > 0 ? "REPAIRED" : `+${Math.round(scrap)}`;
    case "charge":
      return amount > 0 ? `+${amount} ⚡${extra}` : `+${Math.round(scrap)}`;
    case "unit":
      return "FREE LANCER!";
  }
}
