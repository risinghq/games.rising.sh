// ---- character state & animation ------------------------------------------
import type * as THREE from "three";
import { PI, V3, clamp, dampf, rnd, sstep } from "../core/shared.js";
import type { CoreWalkSurface } from "../core/physics.js";
import { groundAt } from "../core/terrain/ground.js";
import type { Building } from "../core/geometry/building-state.js";
import { scene } from "../registry/scene.js";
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
    const t = (this.t += dt);
    this.phase += dt * this.speed * 2.5;
    const m: Motion = {
      c: this,
      g: this.rig,
      t,
      amp: clamp(this.speed / 3.6, 0, 1.25),
      sw: Math.sin(this.phase),
    };
    resetRig(m.g);
    (BODY_POSES.get(this.pose) ?? walk)(m);
    const a = this.action();
    this.cool(dt);
    if (a) ARM_POSES.get(a)?.(m);
    if (this.flinch > 0) m.g.body.rotation.x -= this.flinch * 1.2;
    this.settle(dt);
  }
  /** Timed actions (cast, swing) and talking override the standing act. */
  private action(): string | null {
    if (this.castT > 0) return "cast";
    if (this.swingT > 0) return "swing";
    if (this.talking && this.act !== "lantern") return "talk";
    return this.act;
  }
  private cool(dt: number): void {
    this.castT = Math.max(0, (this.castT || 0) - dt);
    this.swingT = Math.max(0, (this.swingT || 0) - dt);
    this.flinch = Math.max(0, (this.flinch || 0) - dt);
  }
  private settle(dt: number): void {
    this.smoothY =
      this.pose === "stand" ? dampf(this.smoothY, this.y, 18, dt) : this.y;
    this.root.position.set(this.x, this.smoothY, this.z);
    this.root.rotation.y = this.pose === "lie" ? this.yaw0 : this.face;
    this.rig.blob.visible = this.pose === "stand";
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

interface Motion {
  c: Character;
  g: ActorRig;
  t: number;
  /** Stride amplitude from walking speed. */
  amp: number;
  /** Sine of the stride phase. */
  sw: number;
}
type Pose = (m: Motion) => void;

function resetRig(g: ActorRig): void {
  g.root.rotation.x = 0;
  g.root.rotation.z = 0;
  g.hips.rotation.set(0, 0, 0);
  g.body.rotation.set(0, 0, 0);
}

function walk({ c, g, t, amp, sw }: Motion): void {
  g.hips.position.y =
    g.legH + Math.abs(Math.cos(c.phase)) * 0.045 * amp - 0.025 * amp;
  g.legL.rotation.x = sw * 0.75 * amp;
  g.legR.rotation.x = -sw * 0.75 * amp;
  g.kneeL.rotation.x = Math.max(0, Math.sin(c.phase + 1.4)) * 0.9 * amp;
  g.kneeR.rotation.x = Math.max(0, Math.sin(c.phase + 1.4 + PI)) * 0.9 * amp;
  g.armL.rotation.x = -sw * 0.65 * amp;
  g.armR.rotation.x = sw * 0.65 * amp;
  g.armL.rotation.z = 0.08 + Math.sin(t * 1.3) * 0.02;
  g.armR.rotation.z = -0.08 - Math.sin(t * 1.3) * 0.02;
  g.body.rotation.x = 0.07 * amp;
  g.body.scale.y = 1 + Math.sin(t * 2.1 + c.seed) * 0.012 * (1 - amp);
}

/** Whole-body poses; any pose not listed walks or stands. */
const BODY_POSES = new Map<string, Pose>([
  [
    "sit",
    ({ c, g }) => {
      g.hips.position.y = c.sitY;
      g.legL.rotation.x = g.legR.rotation.x = -PI / 2 + 0.1;
      g.kneeL.rotation.x = g.kneeR.rotation.x = PI / 2 - 0.15;
      g.armL.rotation.x = g.armR.rotation.x = -0.5;
      g.armL.rotation.z = 0.1;
      g.armR.rotation.z = -0.1;
      g.body.rotation.x = -0.05;
    },
  ],
  [
    "kneel",
    ({ g }) => {
      g.hips.position.y = g.legH * 0.55;
      g.legL.rotation.x = -1.35;
      g.kneeL.rotation.x = 1.45;
      g.legR.rotation.x = 0.15;
      g.kneeR.rotation.x = 1.75;
      g.armL.rotation.x = g.armR.rotation.x = -0.25;
      g.armL.rotation.z = 0.12;
      g.armR.rotation.z = -0.12;
      g.body.rotation.x = 0.22;
    },
  ],
  [
    "lie",
    ({ g, t }) => {
      g.hips.position.y = g.legH;
      g.root.rotation.x = -PI / 2;
      g.legL.rotation.x = g.legR.rotation.x = 0;
      g.kneeL.rotation.x = g.kneeR.rotation.x = 0;
      g.armL.rotation.set(0, 0, 0.15);
      g.armR.rotation.set(0, 0, -0.15);
      g.body.scale.y = 1 + Math.sin(t * 1.4) * 0.02;
    },
  ],
]);

function hammer({ c, g, t }: Motion): void {
  const k = (t * 1.15) % 1,
    up = k < 0.65 ? sstep(0, 0.65, k) : 1 - sstep(0.65, 0.78, k);
  g.armR.rotation.x = -0.5 - up * 1.9;
  g.armL.rotation.x = -0.7;
  g.body.rotation.x = 0.12 - up * 0.1;
  if (k > 0.76 && c._lastC! <= 0.76) c.onStrike?.();
  c._lastC = k;
}

function lantern({ c, g, t, amp }: Motion): void {
  g.armL.rotation.x =
    -0.42 +
    (c.speed > 0.2 ? Math.sin(c.phase) * 0.12 * amp : Math.sin(t * 1.2) * 0.03);
  g.armL.rotation.z = 0.12;
  if (c.talking) {
    g.armR.rotation.x = -0.4 + Math.sin(t * 4) * 0.2;
    g.armR.rotation.z = -0.3;
  }
  if (c.carryItem) {
    g.armR.rotation.x = -0.95;
    g.armR.rotation.z = 0.35;
  }
}

function cast({ c, g }: Motion): void {
  const k = Math.sin(clamp(c.castT / 0.45, 0, 1) * PI);
  g.armL.rotation.x = -0.42 - k * 1.1;
  g.armL.rotation.z = 0.12 + k * 0.2;
  g.armR.rotation.x = g.orb ? -0.35 - k * 1.7 : -0.3 - k * 1.5;
  g.armR.rotation.z = -0.2 - k * 0.3;
  g.body.rotation.x = -0.08 * k;
}

function swing({ c, g }: Motion): void {
  const k = sstep(0.15, 0.7, 1 - clamp(c.swingT / 0.4, 0, 1));
  g.armR.rotation.x = -2.7 + k * 3.0;
  g.armL.rotation.x = -2.2 + k * 2.4;
  g.body.rotation.x = -0.15 + k * 0.4;
}

function handwork({ g, t }: Motion): void {
  g.armR.rotation.x = -1.1 + Math.sin(t * 7) * 0.06;
  g.armL.rotation.x = -1.1 + Math.cos(t * 7) * 0.06;
  g.armR.rotation.z = 0.25;
  g.armL.rotation.z = -0.25;
  g.body.rotation.x = 0.18;
}

function gesture({ g, t }: Motion): void {
  g.armR.rotation.x = -0.4 + Math.sin(t * 4) * 0.25;
  g.armR.rotation.z = -0.4;
  g.body.rotation.y = Math.sin(t * 1.7) * 0.05;
}

/** Arm poses for an action; they override the arms the body pose set. */
const ARM_POSES = new Map<string, Pose>([
  ["hammer", hammer],
  [
    "stir",
    ({ g, t }) => {
      g.armR.rotation.x = -1.0 + Math.sin(t * 2.6) * 0.18;
      g.armR.rotation.z = -0.25 + Math.cos(t * 2.6) * 0.2;
      g.armL.rotation.x = -0.9 + Math.sin(t * 2.6) * 0.15;
      g.body.rotation.x = 0.15;
    },
  ],
  [
    "wipe",
    ({ g, t }) => {
      g.armR.rotation.x = -1.05;
      g.armR.rotation.z = -0.3 + Math.sin(t * 3.2) * 0.35;
      g.body.rotation.x = 0.12;
    },
  ],
  [
    "drink",
    ({ g, t }) => {
      const k = (t * 0.18) % 1,
        up = k > 0.8 ? Math.sin(((k - 0.8) / 0.2) * PI) : 0;
      g.armR.rotation.x = -0.9 - up * 1.1;
      g.body.rotation.x = -up * 0.15;
    },
  ],
  [
    "strum",
    ({ g, t }) => {
      g.armR.rotation.x = -0.75;
      g.armR.rotation.z = -0.55 + Math.sin(t * 9) * 0.12;
      g.armL.rotation.x = -1.0;
      g.armL.rotation.z = 0.7;
    },
  ],
  ["knit", handwork],
  ["write", handwork],
  [
    "read",
    ({ g, t }) => {
      g.armL.rotation.x = -1.15;
      g.armL.rotation.z = -0.3;
      g.armR.rotation.x = -0.4 + Math.sin(t * 0.7) * 0.1;
      g.body.rotation.x = 0.1;
    },
  ],
  [
    "fish",
    ({ g, t }) => {
      g.armR.rotation.x = -1.0 + Math.sin(t * 0.8) * 0.05;
      g.armL.rotation.x = -1.0;
      g.armL.rotation.z = -0.3;
    },
  ],
  [
    "pray",
    ({ g }) => {
      g.armR.rotation.x = g.armL.rotation.x = -1.2;
      g.armR.rotation.z = 0.45;
      g.armL.rotation.z = -0.45;
      g.body.rotation.x = 0.2;
    },
  ],
  ["wave", gesture],
  ["talk", gesture],
  [
    "staff",
    ({ c, g, t, amp, sw }) => {
      g.armR.rotation.x =
        -0.35 + Math.sin(t * 1.1) * 0.04 + (c.speed > 0.1 ? sw * 0.2 * amp : 0);
    },
  ],
  [
    "spear",
    ({ c, g, sw }) => {
      g.armR.rotation.x = -0.25 + (c.speed > 0.1 ? sw * 0.15 : 0);
    },
  ],
  [
    "candle",
    ({ g }) => {
      g.armR.rotation.x = -0.95;
      g.armR.rotation.z = 0.15;
    },
  ],
  [
    "carry",
    ({ g }) => {
      g.armL.rotation.x = -0.35;
    },
  ],
  ["lantern", lantern],
  ["cast", cast],
  ["swing", swing],
  [
    "warm",
    ({ g }) => {
      g.armR.rotation.x = g.armL.rotation.x = -1.05;
      g.armR.rotation.z = 0.2;
      g.armL.rotation.z = -0.2;
      g.body.rotation.x = 0.12;
    },
  ],
  [
    "point",
    ({ g }) => {
      g.armR.rotation.x = -1.45;
      g.armR.rotation.z = -0.1;
    },
  ],
  [
    "shiver",
    ({ g, t }) => {
      g.armR.rotation.x = g.armL.rotation.x = -0.75;
      g.armR.rotation.z = 0.55;
      g.armL.rotation.z = -0.55;
      g.body.rotation.z = Math.sin(t * 31) * 0.012;
    },
  ],
]);
