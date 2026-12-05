import * as THREE from "three";
import type { GoliathPose, GoliathRig } from "../../three/goliath";
import { setVariant } from "../../three/materials";
import type { GoliathHost } from "./host";
import { clamp01 } from "../../../core/ease";
import { p3 } from "./motion";

/** The topple: staggering, falling, lying there smouldering, sinking away (ms of render time). */
const STAGGER_MS = 520;
const FALL_MS = 950;
const LIE_MS = 2600;
const SINK_MS = 1700;
/** Topple, from death to the slam (wrecks.ts throws the scrap piles out then). */
export const TOPPLE_SLAM_MS = STAGGER_MS + FALL_MS;

const tmp = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/**
 * A destroyed Goliath going down: it staggers, topples round a foot's edge,
 * slams into the ground, smoulders and sinks away (or is swallowed by water
 * or lava). It poses the rig itself; the view only says where the Goliath is.
 */
export class Topple {
  private t = 0;
  /** It falls about this axis, round this point at a foot's edge (both in the rig's own space). */
  private readonly axis: THREE.Vector3;
  private readonly pivot: THREE.Vector3;
  private readonly sign: number;
  private slammed = false;
  /** Came down over water or lava: no slam, it is swallowed. */
  private liquid = false;
  private smokeT = 0;

  constructor(
    private readonly host: GoliathHost,
    private readonly rig: GoliathRig,
    private readonly pose: GoliathPose,
    face: number,
  ) {
    // it falls across the screen (east or west, a little toward the camera), where a fall reads best:
    // over the edge of a foot, about the axis square to that way (taken into its own turned space)
    this.sign = Math.random() < 0.5 ? -1 : 1;
    const d = new THREE.Vector3(this.sign, 0, 0.35).normalize();
    const own = new THREE.Quaternion().setFromAxisAngle(UP, face);
    this.axis = new THREE.Vector3(d.z, 0, -d.x).applyQuaternion(own);
    this.pivot = d.clone().multiplyScalar(0.6).applyQuaternion(own);
  }

  /** It came down from a lift at (gx, gy): over liquid, it is swallowed. */
  touchdown(gx: number, gy: number, visible: boolean): void {
    const fx = this.host.fx;
    this.liquid = fx.liquid(gx, gy);
    if (this.liquid && visible) fx.splash(gx, gy, 14);
  }

  /** Pose the rig as a dead one still hanging from its lift (`hang` 1) or fallen (0). */
  hang(dtMs: number): void {
    this.rig.update(this.deadPose(dtMs, 1, 1));
  }

  /** Topple and sink: true once it has gone (remove and dispose it then). */
  step(dtMs: number, gx: number, gy: number, visible: boolean): boolean {
    this.t += dtMs;
    return this.liquid
      ? this.swallow(dtMs, gx, gy, visible)
      : this.fall(dtMs, visible);
  }

  /** Swallowed: it tips and goes under. */
  private swallow(
    dtMs: number,
    gx: number,
    gy: number,
    visible: boolean,
  ): boolean {
    const k = clamp01(this.t / SINK_MS);
    const body = this.rig.j.body;
    body.rotation.set(0.4 * k, 0, 0.6 * k * this.sign);
    body.position.set(0, -3.2 * k * k, 0);
    if (visible && Math.random() < dtMs / 120)
      this.host.fx.splash(
        gx + (Math.random() - 0.5),
        gy + (Math.random() - 0.5),
        2,
      );
    this.rig.update(this.deadPose(dtMs, 1, 0));
    return k >= 1;
  }

  private fall(dtMs: number, visible: boolean): boolean {
    const fx = this.host.fx;
    const body = this.rig.j.body;
    // staggering: knees buckling, sparks and small blasts across its body
    const stagger = clamp01(this.t / STAGGER_MS);
    if (this.t < STAGGER_MS && visible && Math.random() < dtMs / 90) {
      const j = (["torso", "shoulderL", "shoulderR", "pelvis"] as const)[
        Math.floor(Math.random() * 4)
      ]!;
      const p = p3(
        this.rig.point(
          j,
          [(Math.random() - 0.5) * 0.4, 0.3, (Math.random() - 0.5) * 0.4],
          tmp,
        ),
      );
      fx.sparks(p, 5);
      fx.flash(p, 0.5, 0xffb347, 0.7);
    }
    // then over it goes, round a foot's edge, faster and faster
    const fk = clamp01((this.t - STAGGER_MS) / FALL_MS);
    body.quaternion.setFromAxisAngle(this.axis, (Math.PI / 2 - 0.1) * fk * fk);
    // (round the pivot: the body moves so the pivot stays put)
    tmp.copy(this.pivot).applyQuaternion(body.quaternion);
    body.position.copy(this.pivot).sub(tmp);
    // lying there, then sinking away
    const sink = clamp01((this.t - STAGGER_MS - FALL_MS - LIE_MS) / SINK_MS);
    body.position.y -= sink * sink * 1.6;
    this.rig.update(this.deadPose(dtMs, stagger, 0));
    if (!this.slammed && fk >= 1) {
      this.slammed = true;
      if (visible) this.slam();
    }
    if (this.slammed && sink < 1 && visible) this.smoulder(dtMs);
    return sink >= 1;
  }

  private smoulder(dtMs: number): void {
    this.smokeT -= dtMs;
    if (this.smokeT > 0) return;
    const lie = clamp01((this.t - STAGGER_MS - FALL_MS) / LIE_MS);
    this.smokeT = 140 + lie * 260;
    this.host.fx.buildingSmoke(
      p3(
        this.rig.point(
          "torso",
          [(Math.random() - 0.5) * 0.6, 0.6, (Math.random() - 0.5) * 0.4],
          tmp,
        ),
      ),
      lie < 0.5,
      true,
    );
  }

  /** How a dead Goliath holds itself: knees going, arms limp, eye out. */
  private deadPose(dtMs: number, slump: number, hang: number): GoliathPose {
    const p = this.pose;
    p.dt = dtMs;
    p.speed = 0;
    p.lower = 0.55 * slump;
    p.yaw = p.pitch = p.crane = p.look = p.eye = 0;
    p.droop = 1;
    p.pods = -0.45 * slump;
    p.hang = hang;
    p.ground = undefined;
    return p;
  }

  /** It hits the ground: the slam, a column of smoke, a crash, the camera jolts. */
  private slam(): void {
    const fx = this.host.fx;
    const p = this.rig.point("torso", [0, 0.4, 0], tmp);
    fx.slam(p.x, p.z, 2.6);
    this.host.v.tweens.after(120, () =>
      fx.plume(p.x, p.z, this.host.v.terrain.surfaceAt(p.x, p.z) + 0.4, 1.3, 5),
    );
    fx.sound("topple", p.x, p.z);
    setVariant(this.rig.root, "burnt");
    const rig = this.host.v.rig;
    if (rig.onScreen(p.x, p.z, 60)) rig.shake(520, 0.009);
  }
}
