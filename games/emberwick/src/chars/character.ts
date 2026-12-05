// ---- character state & animation ------------------------------------------
import type * as THREE from "three";
import { PI, V3, clamp, dampf, rnd, sstep } from "../core/shared.js";
import type { CoreWalkSurface } from "../core/physics.js";
import { groundAt } from "../core/terrain/ground.js";
import type { Building } from "../core/geometry/building_state.js";
import { scene } from "../world/scene.js";
import type {
  ActorCircle,
  ActorEntity,
  ActorHome,
  ActorNpcSpec,
  ActorRig,
  ActorSpawn,
} from "./types.js";
import { CHARS, PART_MAT, charMatFree, setPART_MAT } from "./models/parts.js";
import { makeHumanoid } from "./models/humanoid.js";

export class Character implements ActorEntity {
  id: string;
  name: string;
  title: string;
  ug: boolean;
  rig: ActorRig;
  root: THREE.Group;
  x: number;
  z: number;
  y: number;
  vy = 0;
  face: number;
  faceTarget: number;
  r: number;
  speed = 0;
  phase: number;
  t: number;
  pose: string;
  act: string | null;
  sitY: number;
  lines: string[];
  lineIdx = 0;
  amb: string[] | null;
  ambT: number;
  mode: string;
  wp: number[][] | null;
  wpi = 0;
  wait: number;
  b: Building | null;
  f: number;
  talkable: boolean;
  home: ActorHome;
  circle: ActorCircle | null;
  yaw0: number;
  lookYaw = 0;
  talking = false;
  seed: number;
  smoothY: number;
  castT = 0;
  swingT = 0;
  flinch = 0;
  atkT?: number;
  boltT?: number;
  tD = 0;
  vx = 0;
  vz = 0;
  stuck = 0;
  follow?: number;
  followD?: number;
  carryItem?: unknown;
  floorSurf?: CoreWalkSurface | null;
  fixed?: boolean;
  fixedTalk?: boolean;
  away?: boolean;
  gone?: boolean;
  ghost?: boolean;
  echo?: boolean;
  down?: boolean;
  hidden?: boolean;
  spawn?: ActorSpawn | null;
  verb?: string;
  warmth!: number;
  warmthMax!: number;
  fightTarget?: unknown;
  onStrike?: () => void;
  _lastC?: number;
  constructor(o: ActorNpcSpec) {
    this.id = o.id;
    this.name = o.name;
    this.title = o.title || "";
    this.ug = !!o.ug;
    const pm = PART_MAT;
    if (o.free || o.ug) setPART_MAT(charMatFree);
    this.rig = makeHumanoid(o.look);
    setPART_MAT(pm);
    this.root = this.rig.root;
    this.x = o.x;
    this.z = o.z;
    this.y = o.y ?? groundAt(o.x, o.z, 50).h;
    this.vy = 0;
    this.face = o.face ?? 0;
    this.faceTarget = this.face;
    this.r = o.r ?? 0.32;
    this.speed = 0;
    this.phase = rnd(0, 6);
    this.t = rnd(0, 10);
    this.pose = o.pose || "stand";
    this.act = o.act || null;
    this.sitY = o.sitY ?? 0.46;
    this.lines = o.lines || [];
    this.lineIdx = 0;
    this.amb = o.amb || null;
    this.ambT = rnd(4, 12);
    this.mode = o.mode || "idle";
    this.wp = o.wp || null;
    this.wpi = 0;
    this.wait = rnd(0, 2);
    this.b = o.b || null;
    this.f = o.f ?? 0;
    this.talkable = o.talk !== false;
    this.home = { x: this.x, z: this.z, face: this.face };
    this.circle = o.circle || null;
    this.yaw0 = o.lieYaw ?? 0;
    this.lookYaw = 0;
    this.talking = false;
    this.seed = rnd(0, 100);
    this.smoothY = this.y;
    scene.add(this.root);
    CHARS.push(this);
    this.place();
  }
  place(): void {
    this.root.position.set(this.x, this.smoothY, this.z);
    this.root.rotation.y = this.face;
  }
  animate(dt: number): void {
    const g = this.rig,
      t = (this.t += dt);
    const amp = clamp(this.speed / 3.6, 0, 1.25);
    this.phase += dt * this.speed * 2.5;
    const sw = Math.sin(this.phase);
    g.root.rotation.x = 0;
    g.root.rotation.z = 0;
    g.hips.rotation.set(0, 0, 0);
    g.body.rotation.set(0, 0, 0);
    if (this.pose === "sit") {
      g.hips.position.y = this.sitY;
      g.legL.rotation.x = g.legR.rotation.x = -PI / 2 + 0.1;
      g.kneeL.rotation.x = g.kneeR.rotation.x = PI / 2 - 0.15;
      g.armL.rotation.x = g.armR.rotation.x = -0.5;
      g.armL.rotation.z = 0.1;
      g.armR.rotation.z = -0.1;
      g.body.rotation.x = -0.05;
    } else if (this.pose === "kneel") {
      g.hips.position.y = g.legH * 0.55;
      g.legL.rotation.x = -1.35;
      g.kneeL.rotation.x = 1.45;
      g.legR.rotation.x = 0.15;
      g.kneeR.rotation.x = 1.75;
      g.armL.rotation.x = g.armR.rotation.x = -0.25;
      g.armL.rotation.z = 0.12;
      g.armR.rotation.z = -0.12;
      g.body.rotation.x = 0.22;
    } else if (this.pose === "lie") {
      g.hips.position.y = g.legH;
      g.root.rotation.x = -PI / 2;
      g.legL.rotation.x = g.legR.rotation.x = 0;
      g.kneeL.rotation.x = g.kneeR.rotation.x = 0;
      g.armL.rotation.set(0, 0, 0.15);
      g.armR.rotation.set(0, 0, -0.15);
      g.body.scale.y = 1 + Math.sin(t * 1.4) * 0.02;
    } else {
      g.hips.position.y =
        g.legH + Math.abs(Math.cos(this.phase)) * 0.045 * amp - 0.025 * amp;
      g.legL.rotation.x = sw * 0.75 * amp;
      g.legR.rotation.x = -sw * 0.75 * amp;
      g.kneeL.rotation.x = Math.max(0, Math.sin(this.phase + 1.4)) * 0.9 * amp;
      g.kneeR.rotation.x =
        Math.max(0, Math.sin(this.phase + 1.4 + PI)) * 0.9 * amp;
      g.armL.rotation.x = -sw * 0.65 * amp;
      g.armR.rotation.x = sw * 0.65 * amp;
      g.armL.rotation.z = 0.08 + Math.sin(t * 1.3) * 0.02;
      g.armR.rotation.z = -0.08 - Math.sin(t * 1.3) * 0.02;
      g.body.rotation.x = 0.07 * amp;
      g.body.scale.y = 1 + Math.sin(t * 2.1 + this.seed) * 0.012 * (1 - amp);
    }
    // actions override arms
    const a =
      this.castT > 0
        ? "cast"
        : this.swingT > 0
          ? "swing"
          : this.talking && this.act !== "lantern"
            ? "talk"
            : this.act;
    this.castT = Math.max(0, (this.castT || 0) - dt);
    this.swingT = Math.max(0, (this.swingT || 0) - dt);
    this.flinch = Math.max(0, (this.flinch || 0) - dt);
    if (a === "hammer") {
      const c = (t * 1.15) % 1,
        up = c < 0.65 ? sstep(0, 0.65, c) : 1 - sstep(0.65, 0.78, c);
      g.armR.rotation.x = -0.5 - up * 1.9;
      g.armL.rotation.x = -0.7;
      g.body.rotation.x = 0.12 - up * 0.1;
      if (c > 0.76 && this._lastC! <= 0.76) this.onStrike && this.onStrike();
      this._lastC = c;
    } else if (a === "stir") {
      g.armR.rotation.x = -1.0 + Math.sin(t * 2.6) * 0.18;
      g.armR.rotation.z = -0.25 + Math.cos(t * 2.6) * 0.2;
      g.armL.rotation.x = -0.9 + Math.sin(t * 2.6) * 0.15;
      g.body.rotation.x = 0.15;
    } else if (a === "wipe") {
      g.armR.rotation.x = -1.05;
      g.armR.rotation.z = -0.3 + Math.sin(t * 3.2) * 0.35;
      g.body.rotation.x = 0.12;
    } else if (a === "drink") {
      const c = (t * 0.18) % 1,
        up = c > 0.8 ? Math.sin(((c - 0.8) / 0.2) * PI) : 0;
      g.armR.rotation.x = -0.9 - up * 1.1;
      g.body.rotation.x = -up * 0.15;
    } else if (a === "strum") {
      g.armR.rotation.x = -0.75;
      g.armR.rotation.z = -0.55 + Math.sin(t * 9) * 0.12;
      g.armL.rotation.x = -1.0;
      g.armL.rotation.z = 0.7;
    } else if (a === "knit" || a === "write") {
      g.armR.rotation.x = -1.1 + Math.sin(t * 7) * 0.06;
      g.armL.rotation.x = -1.1 + Math.cos(t * 7) * 0.06;
      g.armR.rotation.z = 0.25;
      g.armL.rotation.z = -0.25;
      g.body.rotation.x = 0.18;
    } else if (a === "read") {
      g.armL.rotation.x = -1.15;
      g.armL.rotation.z = -0.3;
      g.armR.rotation.x = -0.4 + Math.sin(t * 0.7) * 0.1;
      g.body.rotation.x = 0.1;
    } else if (a === "fish") {
      g.armR.rotation.x = -1.0 + Math.sin(t * 0.8) * 0.05;
      g.armL.rotation.x = -1.0;
      g.armL.rotation.z = -0.3;
    } else if (a === "pray") {
      g.armR.rotation.x = g.armL.rotation.x = -1.2;
      g.armR.rotation.z = 0.45;
      g.armL.rotation.z = -0.45;
      g.body.rotation.x = 0.2;
    } else if (a === "wave" || a === "talk") {
      g.armR.rotation.x = -0.4 + Math.sin(t * 4) * 0.25;
      g.armR.rotation.z = -0.4;
      g.body.rotation.y = Math.sin(t * 1.7) * 0.05;
    } else if (a === "staff") {
      g.armR.rotation.x =
        -0.35 +
        Math.sin(t * 1.1) * 0.04 +
        (this.speed > 0.1 ? sw * 0.2 * amp : 0);
    } else if (a === "spear") {
      g.armR.rotation.x = -0.25 + (this.speed > 0.1 ? sw * 0.15 : 0);
    } else if (a === "candle") {
      g.armR.rotation.x = -0.95;
      g.armR.rotation.z = 0.15;
    } else if (a === "carry") {
      g.armL.rotation.x = -0.35;
    } else if (a === "lantern") {
      g.armL.rotation.x =
        -0.42 +
        (this.speed > 0.2
          ? Math.sin(this.phase) * 0.12 * amp
          : Math.sin(t * 1.2) * 0.03);
      g.armL.rotation.z = 0.12;
      if (this.talking) {
        g.armR.rotation.x = -0.4 + Math.sin(t * 4) * 0.2;
        g.armR.rotation.z = -0.3;
      }
      if (this.carryItem) {
        g.armR.rotation.x = -0.95;
        g.armR.rotation.z = 0.35;
      }
    } else if (a === "cast") {
      const k = Math.sin(clamp(this.castT / 0.45, 0, 1) * PI);
      g.armL.rotation.x = -0.42 - k * 1.1;
      g.armL.rotation.z = 0.12 + k * 0.2;
      g.armR.rotation.x = -0.3 - k * 1.5;
      g.armR.rotation.z = -0.2 - k * 0.3;
      g.body.rotation.x = -0.08 * k;
      if (this.rig.orb) g.armR.rotation.x = -0.35 - k * 1.7;
    } else if (a === "swing") {
      const u = 1 - clamp(this.swingT / 0.4, 0, 1);
      g.armR.rotation.x = -2.7 + sstep(0.15, 0.7, u) * 3.0;
      g.armL.rotation.x = -2.2 + sstep(0.15, 0.7, u) * 2.4;
      g.body.rotation.x = -0.15 + sstep(0.15, 0.7, u) * 0.4;
    } else if (a === "warm") {
      g.armR.rotation.x = g.armL.rotation.x = -1.05;
      g.armR.rotation.z = 0.2;
      g.armL.rotation.z = -0.2;
      g.body.rotation.x = 0.12;
    } else if (a === "point") {
      g.armR.rotation.x = -1.45;
      g.armR.rotation.z = -0.1;
    } else if (a === "shiver") {
      g.armR.rotation.x = g.armL.rotation.x = -0.75;
      g.armR.rotation.z = 0.55;
      g.armL.rotation.z = -0.55;
      g.body.rotation.z = Math.sin(t * 31) * 0.012;
    }
    if (this.flinch > 0) g.body.rotation.x -= this.flinch * 1.2;
    const fy = this.pose === "lie" ? this.y : this.y;
    this.smoothY = this.pose === "stand" ? dampf(this.smoothY, fy, 18, dt) : fy;
    this.root.position.set(this.x, this.smoothY, this.z);
    this.root.rotation.y = this.face;
    if (this.pose === "lie") this.root.rotation.y = this.yaw0;
    g.blob.visible = this.pose === "stand";
  }
  head(out: THREE.Vector3 = new V3()): THREE.Vector3 {
    return out.set(
      this.x,
      this.smoothY +
        this.rig.headY *
          (this.pose === "sit" ? 0.78 : this.pose === "lie" ? 0.35 : 1),
      this.z,
    );
  }
}
