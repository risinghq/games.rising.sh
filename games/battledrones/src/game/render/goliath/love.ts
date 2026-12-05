import * as THREE from "three";
import type { GoliathRig } from "../../three/goliath";
import { Ease } from "../../three/tween";
import type { Fx } from "../fx";
import { angleDelta, clamp01, lerp } from "../../../core/ease";
import { p3 } from "./motion";

/**
 * Robot Love (ms): they turn to face each other, walk to meet, pause shyly,
 * then reach out — finale.ts LOVE_FINALE bursts the hearts as their arms
 * meet. Each stops this far (tiles) short of the point between them.
 */
const TURN_MS = 900;
const WALK_MS = 2000;
const SHY_MS = 700;
const REACH_MS = 700;
const GAP = 1.05;

const tmp = new THREE.Vector3();

/**
 * One Goliath's part in Robot Love, render-driven (the sim has stopped at the
 * draw): where it stands, which way it faces, how shy and how far its arms
 * reach, as of the last advance().
 */
export class LoveScript {
  x: number;
  y: number;
  face: number;
  /** 0–1 through the shy pause, and 0–1 through the reaching out. */
  shy = 0;
  reach = 0;
  private t = 0;
  private heartT = 0;
  private readonly x1: number;
  private readonly y1: number;
  private readonly f1: number;

  /** From where it stands, facing `face`, toward the Goliath at (px, py) and the meeting point (mx, my). */
  constructor(
    private readonly x0: number,
    private readonly y0: number,
    private readonly f0: number,
    mx: number,
    my: number,
    px: number,
    py: number,
  ) {
    const d = Math.hypot(px - x0, py - y0) || 1;
    const dx = (px - x0) / d;
    const dy = (py - y0) / d;
    this.x = x0;
    this.y = y0;
    this.face = f0;
    this.x1 = mx - dx * GAP;
    this.y1 = my - dy * GAP;
    this.f1 = Math.atan2(dx, -dy);
  }

  advance(dtMs: number): void {
    this.t += dtMs;
    const t = this.t;
    this.face =
      this.f0 +
      angleDelta(this.f0, this.f1) * Ease.sineInOut(clamp01(t / TURN_MS));
    const walk = Ease.sineInOut(clamp01((t - TURN_MS) / WALK_MS));
    this.x = lerp(this.x0, this.x1, walk);
    this.y = lerp(this.y0, this.y1, walk);
    this.shy = clamp01((t - TURN_MS - WALK_MS) / SHY_MS);
    this.reach = Ease.sineInOut(
      clamp01((t - TURN_MS - WALK_MS - SHY_MS) / REACH_MS),
    );
  }

  /** The pink eye glows; hearts bubble up out of it, faster as its arms reach out. */
  emit(dtMs: number, fx: Fx, rig: GoliathRig): void {
    if (dtMs <= 0 || this.shy <= 0) return;
    if (this.shy > 0.15 && Math.random() < dtMs / 120)
      fx.flash(p3(rig.muzzle("eye", tmp)), 0.55, 0xff5fa2, 0.7);
    this.heartT -= dtMs;
    if (this.heartT > 0) return;
    this.heartT = (110 + Math.random() * 90) * (1 - this.reach * 0.5);
    fx.hearts(
      p3(rig.point("head", [(Math.random() - 0.5) * 0.3, 0.38, 0], tmp)),
      1 + (Math.random() < 0.4 ? 1 : 0),
    );
    if (Math.random() < 0.5)
      fx.hearts(
        p3(rig.point("torso", [(Math.random() - 0.5) * 0.9, 0.8, 0.1], tmp)),
        1,
      );
  }
}
