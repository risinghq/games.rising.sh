import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Faction } from "../../../sim/types";
import type { Vec3 } from "../builder";
import { ik } from "../infantry";
import { modelMesh } from "../materials";
import { goliathParts } from "./parts";
import { type GoliathPose, REST } from "./pose";
import {
  AT,
  GOLIATH_RIG,
  type GoliathGun,
  type GoliathJoint,
  type GoliathPart,
  GUNS,
  JOINTS,
  MUZZLE,
} from "./skeleton";

const tmpQ = new THREE.Quaternion();
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (a: number, b: number, x: number) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const frac = (x: number) => x - Math.floor(x);

/**
 * One Goliath: a group to place at its ground point, turned to its facing
 * (rotation.y = -facing) and scaled by unitScale, holding its joints. Call
 * update() every frame with a pose; feet that land call `onStep` (dust, a
 * stomp) with their world point.
 */
export class GoliathRig {
  readonly root = new THREE.Group();
  readonly j = {} as Record<GoliathJoint, THREE.Group>;
  /** Every part's mesh, and what it is. */
  readonly meshes: { mesh: THREE.Mesh; part: GoliathPart }[] = [];
  /** Gait position (strides walked) and how much it is walking (0–1). */
  phase = 0;
  private move = 0;
  /** Each foot's last place in its stride (catches it landing). */
  private lastU = [0, 0.5];
  private recoil: Record<GoliathGun, number> = {
    cannonL: 0,
    cannonR: 0,
    podL: 0,
    podR: 0,
    mgL: 0,
    mgR: 0,
    eye: 0,
  };
  /** A foot came down (0 left, 1 right) at this world point (reused: read it at once). */
  onStep: ((foot: number, at: THREE.Vector3) => void) | null = null;
  private stepAt = new THREE.Vector3();
  /** Per foot this frame: ahead of the hip, lifted, ground under it (reused, no per-frame garbage). */
  private fs = [0, 0];
  private lifts = [0, 0];
  private gs = [0, 0];
  /** Joints posed together, looked up once. */
  private legs: [THREE.Group, THREE.Group, THREE.Group][];
  private spikes: [THREE.Group, THREE.Group, number, number][];

  constructor(
    readonly faction: Faction,
    shadows = true,
  ) {
    for (const name of JOINTS) {
      const g = new THREE.Group();
      const [parent, at] = AT[name];
      g.position.set(...at);
      this.j[name] = g;
      (parent ? this.j[parent] : this.root).add(g);
    }
    const J = this.j;
    J.thighL.rotation.order = J.thighR.rotation.order = "ZXY";
    J.footL.rotation.order = J.footR.rotation.order = "XZY";
    J.torso.rotation.order = "YXZ";
    J.boom.rotation.order = "YZX";
    this.legs = [
      [J.thighL, J.shinL, J.footL],
      [J.thighR, J.shinR, J.footR],
    ];
    this.spikes = [
      [J.spikeFL, J.rodFL, -1, -1],
      [J.spikeFR, J.rodFR, 1, -1],
      [J.spikeBL, J.rodBL, -1, 1],
      [J.spikeBR, J.rodBR, 1, 1],
    ];
    for (const p of goliathParts(faction)) {
      const mesh = modelMesh(p.geo, shadows);
      J[p.joint].add(mesh);
      this.meshes.push({ mesh, part: p.part });
      // (the inner frame only shows on the Gantry: the finished armour hides it)
      if (p.part === "frame") mesh.visible = false;
    }
    this.update(REST);
  }

  /** Kick a gun back (it eases home over ~160 ms). */
  kick(gun: GoliathGun): void {
    this.recoil[gun] = 1;
  }

  /** World point of a joint-space point, into `out` (call after update()). */
  point(joint: GoliathJoint, at: Vec3, out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    return this.j[joint].localToWorld(out.set(at[0], at[1], at[2]));
  }

  /** Where a weapon's shot leaves it (world), into `out`. */
  muzzle(gun: GoliathGun, out: THREE.Vector3): THREE.Vector3 {
    if (gun === "eye") return this.point("head", MUZZLE.laser, out);
    const kind = gun.startsWith("cannon")
      ? "cannon"
      : gun.startsWith("pod")
        ? "pod"
        : "mg";
    return this.point(gun, MUZZLE[kind], out);
  }

  /** Pose every joint for this frame. */
  update(p: GoliathPose): void {
    const sec = p.dt / 1000;
    const scale = this.root.scale.x || 1;
    for (const k of GUNS)
      this.recoil[k] = Math.max(0, this.recoil[k] - sec * 6);
    this.advanceGait(p, sec, scale);
    const splay = GOLIATH_RIG.splay * p.lower;
    this.plantFeet(p, scale, splay);
    const pelvisY = this.posePelvis(p);
    this.poseLegs(p, splay, pelvisY);
    this.poseSpikes(p);
    this.poseTorso(p);
    this.poseArms(p);
    this.poseBackpack(p);
    this.showEye(p);
  }

  /** The walk's blend (0 standing … 1 striding) and the gait position, from ground speed. */
  private advanceGait(p: GoliathPose, sec: number, scale: number): void {
    const walking = p.speed > 0.05 && p.hang < 0.5 && p.lower < 0.05 ? 1 : 0;
    this.move +=
      (walking - this.move) *
      (1 - Math.exp(-sec * (walking > this.move ? 5 : 3)));
    this.phase += (p.speed * sec * (1 - p.lower)) / (GOLIATH_RIG.cycle * scale);
  }

  /**
   * A heavy stride whose planted feet slide back at just the ground speed:
   * each foot's place ahead of the hip, its lift, and the ground under it.
   */
  private plantFeet(p: GoliathPose, scale: number, splay: number): void {
    const D = GOLIATH_RIG;
    const m = this.move;
    const stride = D.cycle * D.stance;
    const root = this.root;
    const c = Math.cos(root.rotation.y);
    const sn = Math.sin(root.rotation.y);
    const { fs, lifts, gs } = this;
    for (let i = 0; i < 2; i++) {
      const u = frac(this.phase + i * 0.5);
      let f: number;
      let lift = 0;
      if (u < D.stance) f = stride * (0.5 - u / D.stance);
      else {
        const k = (u - D.stance) / (1 - D.stance);
        f = stride * (k * k * (3 - 2 * k) - 0.5);
        lift = D.lift * Math.sin(Math.PI * k);
      }
      fs[i] = f * m;
      lifts[i] = lift * m;
      const fx = (i ? 1 : -1) * (D.hipX + Math.tan(splay) * D.hipY * 0.7);
      if (p.ground && p.hang < 0.5) {
        const wx = root.position.x + (fx * c + fs[i]! * sn) * scale;
        const wz = root.position.z + (-fx * sn + fs[i]! * c) * scale;
        gs[i] = Math.max(
          -0.3,
          Math.min(0.3, (p.ground(wx, wz) - root.position.y) / scale),
        );
        // landed: dust and a stomp where it came down
        if (this.onStep && m > 0.4 && u < this.lastU[i]!)
          this.onStep(i, this.stepAt.set(wx, p.ground(wx, wz), wz));
      }
      this.lastU[i] = u;
    }
  }

  /** The pelvis's height and lean over the planted feet; returns its height. */
  private posePelvis(p: GoliathPose): number {
    const D = GOLIATH_RIG;
    const m = this.move;
    const u0 = frac(this.phase);
    const stride = D.cycle * D.stance;
    const reach = (D.thigh + D.shin) * 0.97;
    const runHip =
      D.ankle + Math.sqrt(Math.max(0, reach * reach - stride * stride * 0.25));
    // (the body dips just after each footfall, taking the weight)
    const bob = -0.035 * (0.5 + 0.5 * Math.cos(4 * Math.PI * (u0 - 0.06))) * m;
    const walkHips = lerp(D.hipY, runHip, m) + bob;
    const hips = lerp(walkHips, D.hipY - D.lower, p.lower);
    const [gl, gr] = this.gs as [number, number];
    const pelvisY = hips + Math.min(gl, gr) * (1 - p.hang);
    // (the weight rides over the planted foot)
    const sway = Math.cos(2 * Math.PI * (u0 - D.stance / 2)) * m;
    this.j.pelvis.position.set(-sway * 0.035, pelvisY, 0);
    this.j.pelvis.rotation.set(
      p.pitch * (1 - p.hang) - 0.03 * m,
      0,
      Math.atan2(gr - gl, D.hipX * 2) * 0.5 + sway * 0.025,
    );
    return pelvisY;
  }

  /** Two-bone IK onto each foot (in the splayed leg's plane), soles kept flat on the ground. */
  private poseLegs(p: GoliathPose, splay: number, pelvisY: number): void {
    const D = GOLIATH_RIG;
    const m = this.move;
    for (let i = 0; i < 2; i++) {
      const sx = i ? 1 : -1;
      const dv = pelvisY - (this.gs[i]! + D.ankle + this.lifts[i]!);
      let [th, sh] = ik(this.fs[i]!, dv / Math.cos(splay), D.thigh, D.shin);
      let toe = (this.lifts[i]! / D.lift) * 0.22;
      if (p.hang > 0) {
        // hanging under the lift: legs dangle, swaying a little, toes down
        const swing = Math.sin(this.phase * 0.7 + i * 1.7) * 0.06;
        th = lerp(th, 0.18 + swing, p.hang);
        sh = lerp(sh, -0.34, p.hang);
        toe = lerp(toe, -0.5, p.hang);
      }
      // (the sole follows the ground's slope: the pelvis's lean into the stride is taken back out)
      const [thigh, shin, foot] = this.legs[i]!;
      thigh.rotation.set(th, 0, sx * splay);
      shin.rotation.set(sh, 0, 0);
      foot.rotation.set(-(th + sh) + 0.03 * m + toe, 0, -sx * splay);
    }
  }

  /** Stabiliser spikes: they swing out, then the rods drive down into the ground. */
  private poseSpikes(p: GoliathPose): void {
    const out = smooth(0, 0.5, p.spikes);
    const drive = smooth(0.35, 1, p.spikes);
    for (const [sp, rod, sx, sz] of this.spikes) {
      sp.rotation.set(
        -sz * lerp(0.08, 0.35, out),
        0,
        sx * lerp(0.32, 0.5, out),
      );
      rod.position.y = -0.32 * drive;
    }
  }

  /** The torso twists to its target and leans into the stride; the head scans, kicks back and bows. */
  private poseTorso(p: GoliathPose): void {
    const J = this.j;
    const m = this.move;
    const u0 = frac(this.phase);
    J.torso.rotation.set(
      -0.05 * m,
      p.yaw,
      Math.sin(2 * Math.PI * u0) * 0.025 * m,
    );
    J.torso.rotation.x -= 0.12 * (p.hug ?? 0);
    J.head.rotation.set(
      0.04 - this.recoil.eye * 0.08 + (p.nod ?? 0),
      p.look,
      0,
    );
  }

  /** Arms swing a little with the stride; drooped, the cannons hang at the ground. Pods and guns kick. */
  private poseArms(p: GoliathPose): void {
    const J = this.j;
    const R = this.recoil;
    const m = this.move;
    const hug = p.hug ?? 0;
    const swing = Math.sin(2 * Math.PI * frac(this.phase)) * 0.07 * m;
    for (let i = 0; i < 2; i++) {
      const sx = i ? 1 : -1;
      const kick = i ? R.cannonR : R.cannonL;
      // (reaching out, the arms swing in and up toward the one in front)
      (i ? J.shoulderR : J.shoulderL).rotation.set(
        -sx * swing * (1 - p.droop) - 0.06 * kick + 0.12 * p.droop + 0.55 * hug,
        sx * 0.5 * hug,
        -sx * 0.1 * p.droop,
      );
      const a = 0.04 - 1.15 * p.droop + 0.25 * hug;
      const gun = i ? J.cannonR : J.cannonL;
      gun.rotation.set(a, 0, 0);
      const at = AT[i ? "cannonR" : "cannonL"][1];
      // (the kick drives the cannon straight back along its own barrel)
      gun.position.set(
        at[0],
        at[1] - Math.sin(a) * kick * 0.14,
        at[2] + Math.cos(a) * kick * 0.14,
      );
      (i ? J.podR : J.podL).rotation.set(
        GOLIATH_RIG.podPitch + p.pods - (i ? R.podR : R.podL) * 0.08,
        0,
        0,
      );
      const mg = AT[i ? "mgR" : "mgL"][1];
      (i ? J.mgR : J.mgL).position.set(
        mg[0],
        mg[1],
        mg[2] + (i ? R.mgR : R.mgL) * 0.04,
      );
    }
  }

  /** The hopper and crane fold away walking, unfold anchored (the crane slewing as it works). */
  private poseBackpack(p: GoliathPose): void {
    const J = this.j;
    J.hopper.rotation.x = 0.6 * smooth(0, 0.6, p.unfold);
    J.lid.rotation.x = 2.0 * smooth(0.3, 1, p.unfold);
    const ub = smooth(0.15, 0.75, p.unfold);
    const uj = smooth(0.45, 1, p.unfold);
    J.boom.rotation.set(
      lerp(Math.PI - 0.12, 0.42, ub),
      p.crane * uj,
      lerp(0, -0.55, ub),
    );
    J.jib.rotation.x = lerp(-(Math.PI - 0.22), 1.1, uj);
    J.hook.visible = uj > 0.4;
    // (the hook hangs plumb under the jib)
    tmpQ
      .copy(J.pelvis.quaternion)
      .multiply(J.torso.quaternion)
      .multiply(J.boom.quaternion)
      .multiply(J.jib.quaternion)
      .invert();
    J.hook.quaternion.copy(tmpQ);
  }

  /** The eye, lit, dark or pink. */
  private showEye(p: GoliathPose): void {
    const love = (p.love ?? 0) >= 0.5;
    const lit = p.eye >= 0.5 && !love;
    for (const { mesh, part } of this.meshes) {
      if (part === "eyeLit") mesh.visible = lit;
      else if (part === "eyeDark") mesh.visible = !lit && !love;
      else if (part === "eyeLove") mesh.visible = love;
    }
  }

  /**
   * Bake the current pose into one plain geometry in the rig's own space:
   * only the parts asked for (default: the finished mech, eye lit).
   */
  bake(parts?: readonly GoliathPart[]): THREE.BufferGeometry {
    this.root.updateMatrixWorld(true);
    const inv = this.root.matrixWorld.clone().invert();
    const list: THREE.BufferGeometry[] = [];
    for (const { mesh, part } of this.meshes) {
      if (
        parts
          ? !parts.includes(part)
          : part === "eyeDark" || part === "eyeLove" || part === "frame"
      )
        continue;
      list.push(
        mesh.geometry
          .clone()
          .applyMatrix4(
            new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld),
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
