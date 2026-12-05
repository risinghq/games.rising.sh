// fallow-ignore-file unused-class-member
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Faction } from "../../../sim/types";
import { modelMat } from "../materials";
import { lerp } from "../../../core/ease";
import { backOut, jitter } from "./math";
import { botParts, squadGeo } from "./parts";
import { groundLift, sidestep } from "./placement";
import {
  airbornePose,
  fallPose,
  riseOf,
  seatedPose,
  walkPose,
  writeBones,
} from "./pose";
import {
  J,
  INFANTRY_JOINTS,
  parentOf,
  restAt,
  SPECS,
  type BotKind,
  type Spec,
} from "./spec";
import type { Bot, RigState, Trip } from "./types";

const tmpV = new THREE.Vector3();
const ident = new THREE.Matrix4();

/**
 * Riders sit well under their size on the map: a dropship no bigger than a
 * Mastodon seats two whole squads down its benches (the map's robots are drawn
 * big for readability, see Spec.size).
 */
export const RIDER_SCALE = 0.4;

/**
 * One squad of robots on the map (or riding in a Condor's bay): a group to
 * place at the squad's position, turned to its facing (rotation.y = -facing),
 * holding the skinned mesh and its robots' bones.
 */
export class SquadRig {
  readonly root = new THREE.Group();
  readonly mesh: THREE.SkinnedMesh;
  readonly spec: Spec;
  readonly bots: Bot[] = [];
  /** A robot hit the ground (falling over, or dropping out of a Condor): world point. */
  onImpact: ((p: THREE.Vector3, kind: "fall" | "land") => void) | null = null;
  private move = 0;
  private ready = 0;
  private time = 0;
  private last: RigState = { dt: 0, speed: 0, aim: 0, pitch: 0, alive: 0 };

  constructor(
    readonly kind: BotKind,
    readonly faction: Faction,
    seed = 0,
    alive?: number,
  ) {
    const s = (this.spec = SPECS[kind]);
    const bones: THREE.Bone[] = [];
    for (let i = 0; i < s.n; i++) {
      const b: THREE.Bone[] = [];
      for (let j = 0; j < INFANTRY_JOINTS; j++) {
        const bone = new THREE.Bone();
        bone.position.set(...restAt(s, j));
        if (j === J.gun) bone.rotation.order = "ZYX";
        b.push(bone);
        bones.push(bone);
      }
      for (let j = 1; j < INFANTRY_JOINTS; j++) b[parentOf(s, j)]!.add(b[j]!);
      const slot = s.slots[i]!;
      b[J.root]!.position.set(slot[0], 0, slot[1]);
      this.root.add(b[J.root]!);
      const r = jitter(seed * 13.7 + i * 3.1);
      this.bots.push({
        b,
        slot,
        seat: null,
        phase: r * Math.PI * 2,
        rate: 0.94 + jitter(seed + i * 7.3) * 0.12,
        seed: r,
        up: true,
        fallT: -1,
        fallX: 0,
        fallZ: 0,
        landed: false,
        recoil: 0,
        aim: 0,
        look: 0,
        yaw: (jitter(seed * 3.3 + i) - 0.5) * 0.7,
        scale: s.size * (0.96 + jitter(seed * 5.1 + i * 1.7) * 0.08),
        pop: 1,
        trip: null,
        gone: false,
        px: 0,
        pz: 0,
      });
    }
    const mesh = new THREE.SkinnedMesh(
      squadGeo(kind, faction),
      modelMat("normal"),
    );
    mesh.bind(
      new THREE.Skeleton(
        bones,
        bones.map(() => new THREE.Matrix4()),
      ),
      ident,
    );
    // a fixed bound round the formation (the bones never stray far): no per-frame recompute
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.15, 0), 0.75);
    mesh.userData.model = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.mesh = mesh;
    this.root.add(mesh);
    // a squad that arrives already hurt shows only its survivors
    if (alive !== undefined)
      for (let r = 0; r < s.n - alive; r++) {
        const bot = this.bots[s.falls[r]!]!;
        bot.up = false;
        bot.gone = true;
        bot.b[J.root]!.scale.setScalar(1e-4);
      }
    this.update({ dt: 0, speed: 0, aim: 0, pitch: 0, alive: alive ?? s.n });
  }

  /** Robots on their feet (not falling, not gone). */
  standing(): number[] {
    const out: number[] = [];
    this.bots.forEach((b, i) => b.up && !b.trip && out.push(i));
    return out;
  }

  /** Everything has boarded or sunk away: the rig can go. */
  get done(): boolean {
    return this.bots.every((b) => b.gone);
  }

  /** Free the GPU side (the skeleton's bone texture) once the rig is off the scene for good. */
  dispose(): void {
    this.mesh.skeleton.dispose();
  }

  /** Robots pop in one after another (rolled out of the Assembly Bay), after `delay` ms. */
  popIn(delay = 0): void {
    this.bots.forEach((b, i) => (b.pop = -delay / 280 - i * 0.28));
  }

  /** Sit the robots in a Condor's bay: seats in this rig's space (tiles), facing yaw (rad, 0 = north). */
  seat(seats: { x: number; y: number; z: number; yaw: number }[]): void {
    this.bots.forEach((b, i) => (b.seat = seats[i] ?? null));
    this.root.scale.setScalar(RIDER_SCALE);
    // (a bench is longer than a formation is wide)
    this.mesh.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(0, 0.1, 0),
      1.6,
    );
  }

  /**
   * Robots drop from `from` (this rig's space) to their slots, a beat apart:
   * out of a Condor, starting at `s0` of their size (a rider's) and growing
   * to full size as they jump.
   */
  dropFrom(from: THREE.Vector3, spread: number, s0 = 1): void {
    this.bots.forEach((b, i) => {
      if (!b.up) return;
      const f = from.clone();
      f.x += (jitter(b.seed * 9 + i) - 0.5) * spread;
      f.z += (jitter(b.seed * 5 + i) - 0.5) * spread;
      b.trip = {
        from: f,
        to: null,
        t: -i * 70,
        dur: 420,
        arc: 0,
        away: false,
        s0,
      };
    });
  }

  /** Robots hop up into a Condor at `to` (this rig's space) and are gone. */
  board(to: THREE.Vector3): void {
    this.bots.forEach((b, i) => {
      if (!b.up) {
        b.gone = true;
        return;
      }
      const p = b.b[J.root]!.position;
      b.trip = {
        from: p.clone(),
        to: to.clone(),
        t: -i * 55,
        dur: 360,
        arc: 0.25,
        away: true,
        s0: 1,
      };
    });
  }

  /**
   * Out of sight: skip to the end of whatever was playing (no sparks). The
   * pop-in and a drop are over, robots the squad has lost are gone and the
   * rest stand in their slots — else they'd play out on first sight (dropped
   * robots streaking in from a Condor drawn far away).
   */
  settle(alive: number): void {
    const s = this.spec;
    const down = s.n - Math.max(0, Math.min(s.n, alive));
    for (let r = 0; r < s.n; r++) {
      const bot = this.bots[s.falls[r]!]!;
      bot.pop = 1;
      bot.recoil = 0;
      bot.fallT = -1;
      if (bot.trip && !bot.trip.away) bot.trip = null;
      if (r < down) {
        bot.trip = null;
        bot.up = false;
        bot.gone = true;
        bot.b[J.root]!.scale.setScalar(1e-4);
      } else if (!bot.trip) {
        bot.up = true;
        bot.gone = false;
      }
    }
  }

  /** Every standing robot falls (the squad was wiped out). */
  fallAll(): void {
    this.bots.forEach((b, i) => {
      if (!b.up) return;
      this.topple(b);
      b.fallT = -i * 90; // not quite together
    });
  }

  /**
   * Robot `i` fires: it snaps its weapon up, kicks, and its muzzle's world
   * position goes in `out`. Null if it is down (or busy hopping).
   */
  fire(i: number, out: THREE.Vector3): THREE.Vector3 | null {
    const bot = this.bots[i];
    if (!bot || !bot.up || bot.trip) return null;
    bot.aim = 1;
    bot.recoil = 1;
    this.pose(i, this.last, 0);
    const g = bot.b[J.gun]!;
    g.updateWorldMatrix(true, false);
    return g.localToWorld(out.set(...this.spec.muzzle));
  }

  /** World position of robot `i`'s muzzle as it stands (no kick). */
  muzzle(i: number, out: THREE.Vector3): THREE.Vector3 {
    const g = this.bots[i]!.b[J.gun]!;
    g.updateWorldMatrix(true, false);
    return g.localToWorld(out.set(...this.spec.muzzle));
  }

  /** World position of robot `i`'s chest. */
  chest(i: number, out: THREE.Vector3): THREE.Vector3 {
    const t = this.bots[i]!.b[J.torso]!;
    t.updateWorldMatrix(true, false);
    return t.localToWorld(out.set(0, 0.05, 0));
  }

  update(st: RigState): void {
    const s = this.spec;
    const k = st.dt / 1000;
    this.time += st.dt;
    this.last = st;
    this.settleStanding(st.alive);
    const moveTarget = Math.min(1, st.speed / 0.5);
    this.move += (moveTarget - this.move) * (1 - Math.exp(-k * 9));
    this.ready += ((st.ready ?? 0) - this.ready) * (1 - Math.exp(-k * 6));
    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i]!;
      // (strides scale with the robot: its feet keep pace with the ground)
      bot.phase +=
        k * (st.speed / (s.cycle * bot.scale)) * Math.PI * 2 * bot.rate;
      const want = bot.seat ? 0 : st.aim;
      bot.aim +=
        (want - bot.aim) * (1 - Math.exp(-k * (want > bot.aim ? 12 : 2.5)));
      bot.recoil = Math.max(0, bot.recoil - k * 7);
      const scan =
        (0.55 * Math.sin(this.time / 1500 + bot.seed * 9) +
          0.3 * Math.sin(this.time / 610 + bot.seed * 3)) *
        (1 - bot.aim);
      bot.look +=
        (scan * (1 - this.move * 0.8) - bot.look) * (1 - Math.exp(-k * 4));
      if (bot.pop < 1) bot.pop = Math.min(1, bot.pop + k / 0.28);
      this.pose(i, st, st.dt);
    }
  }

  /** As HP falls, robots fall in order; healed back up, they rejoin. */
  private settleStanding(alive: number): void {
    const s = this.spec;
    const down = s.n - Math.max(0, Math.min(s.n, alive));
    for (let r = 0; r < s.n; r++) {
      const bot = this.bots[s.falls[r]!]!;
      const stand = r >= down;
      if (stand && !bot.up) {
        if (bot.trip?.away) continue;
        bot.up = true;
        bot.gone = false;
        bot.fallT = -1;
        bot.pop = 0;
      } else if (!stand && bot.up) this.topple(bot);
    }
  }

  private topple(bot: Bot): void {
    bot.up = false;
    bot.fallT = 0;
    bot.landed = false;
    bot.trip = null;
    // outward, away from the squad's centre: never across a robot still standing
    const [sx, sz] = bot.slot;
    const side = Math.abs(sx) > Math.abs(sz);
    bot.fallX = side ? 0 : sz > 0 ? 1 : -1;
    bot.fallZ = side ? (sx > 0 ? -1 : 1) : 0;
  }

  private hide(bot: Bot): void {
    bot.gone = true;
    bot.b[J.root]!.scale.setScalar(1e-4);
  }

  /** Pose robot `i`'s bones (advancing its fall or trip by `dt` ms). */
  private pose(i: number, st: RigState, dt: number): void {
    const s = this.spec;
    const bot = this.bots[i]!;
    const root = bot.b[J.root]!;
    if (bot.gone) {
      root.scale.setScalar(1e-4);
      return;
    }
    const pose = walkPose(s, bot, this.move, this.time, st);
    const rise = riseOf(bot, this.ready);
    if (bot.seat) seatedPose(pose, s, bot, rise, this.time);
    if (bot.fallT >= 0 || bot.fallT < -1) {
      const sunk = fallPose(pose, s, bot, dt, () =>
        this.onImpact?.(this.chest(i, tmpV), "fall"),
      );
      if (sunk) return this.hide(bot);
    }
    this.place(bot, st, dt, pose.sink, pose.rootX, pose.rootZ, pose.idle, rise);
    if (bot.trip) this.travel(i, bot, bot.trip, dt);
    if (bot.gone) return;
    if (bot.trip) airbornePose(pose, bot.trip.away);
    const popped = bot.pop >= 1 ? 1 : bot.pop <= 0 ? 0 : backOut(bot.pop);
    if (bot.trip && !bot.trip.away)
      pose.scale *= lerp(
        bot.trip.s0,
        1,
        Math.max(0, Math.min(1, bot.trip.t / bot.trip.dur)),
      );
    if (!bot.trip?.away)
      root.scale.setScalar(Math.max(1e-4, pose.scale * popped));
    writeBones(bot, pose, s);
  }

  /** Put the robot on its bench seat, or its formation slot on the ground under it. */
  private place(
    bot: Bot,
    st: RigState,
    dt: number,
    sink: number,
    rootX: number,
    rootZ: number,
    idle: number,
    rise: number,
  ): void {
    const root = bot.b[J.root]!;
    if (bot.seat) {
      // (stood up, a half step in off the bench and turned aft)
      root.position.set(bot.seat.x * (1 - rise * 0.18), bot.seat.y, bot.seat.z);
      root.rotation.set(0, bot.seat.yaw * (1 + rise), 0);
      return;
    }
    if (st.avoid && bot.up) sidestep(bot, this.root, st.avoid, dt);
    const lx = bot.slot[0] + bot.px;
    const lz = bot.slot[1] + bot.pz;
    root.position.set(lx, sink, lz);
    if (st.ground) root.position.y += groundLift(this.root, lx, lz, st.ground);
    root.rotation.set(rootX, bot.yaw * idle, rootZ);
  }

  /** Move a robot along its trip (a drop out of a Condor, or a hop into one). */
  private travel(i: number, bot: Bot, tr: Trip, dt: number): void {
    tr.t += dt;
    const root = bot.b[J.root]!;
    const k = Math.max(0, Math.min(1, tr.t / tr.dur));
    const to =
      tr.to ??
      tmpV.set(bot.slot[0] + bot.px, root.position.y, bot.slot[1] + bot.pz);
    const toX = to.x;
    const toY = to.y;
    const toZ = to.z;
    if (tr.away) {
      // a quick hop up and in, shrinking into the bay
      const e = k * (2 - k);
      root.position.set(
        lerp(tr.from.x, toX, e),
        lerp(tr.from.y, toY, e) + Math.sin(k * Math.PI) * tr.arc,
        lerp(tr.from.z, toZ, e),
      );
      root.scale.setScalar(Math.max(1e-4, bot.scale * (1 - k * 0.7)));
      if (k >= 1) {
        bot.trip = null;
        bot.gone = true;
        root.scale.setScalar(1e-4);
      }
      return;
    }
    // dropping: out over the slot, falling faster as it goes
    const e = k * k;
    root.position.set(
      lerp(tr.from.x, toX, Math.min(1, k * 1.6)),
      lerp(tr.from.y, toY, e),
      lerp(tr.from.z, toZ, Math.min(1, k * 1.6)),
    );
    if (k >= 1) {
      bot.trip = null;
      if (this.onImpact)
        this.onImpact(
          this.chest(i, tmpV).setY(this.root.position.y + root.position.y),
          "land",
        );
    }
  }

  /**
   * Bake the robots' current pose into one plain (unskinned) geometry in
   * this rig's space: `robots` and `joints` pick what to include (the
   * gallery, a half-built robot on the Assembly Bay's cradle).
   */
  bake(robots?: number[], joints?: number[]): THREE.BufferGeometry {
    const parts = botParts(this.kind, this.faction);
    this.root.updateMatrixWorld(true);
    const inv = this.root.matrixWorld.clone().invert();
    const list: THREE.BufferGeometry[] = [];
    for (const i of robots ?? this.bots.map((_, i) => i))
      for (const j of joints ?? [...Array(INFANTRY_JOINTS).keys()]) {
        const p = parts[j];
        const bone = this.bots[i]?.b[j];
        if (!p || !bone) continue;
        list.push(
          p
            .clone()
            .applyMatrix4(
              new THREE.Matrix4().multiplyMatrices(inv, bone.matrixWorld),
            ),
        );
      }
    const g = mergeGeometries(list, false)!;
    for (const l of list) l.dispose();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}
