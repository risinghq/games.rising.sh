// ---- Grumblethorn, the sleeping troll ------------------------------------------------------
import * as THREE from "three";
import { PI, R, TAU, UPV, V3, rnd, shade } from "../core/shared.js";
import type { CoreVec3 } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { ball, box, cyl, lathe, torus } from "../core/geometry/primitives.js";
import { addCircW, addColW } from "../core/physics.js";
import type { Building } from "../core/geometry/building-state.js";
import { scene } from "../registry/scene.js";
import type {
  ActorCircle,
  ActorEntity,
  ActorHome,
  ActorSpawn,
} from "./types.js";
import {
  CHARS,
  PART_MAT,
  charMatFree,
  cone,
  partMesh,
  setPART_MAT,
} from "./models/parts.js";
import { player } from "../registry/placement.js";
import { PS, _pc } from "../systems/particles.js";
import { _pv } from "../systems/underground.js";

function limb(
  a: CoreVec3,
  b: CoreVec3,
  r0: number,
  r1: number,
  c: THREE.ColorRepresentation,
  pat = PAT.NOISE,
  seg = 9,
): void {
  const d = new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
    L = d.length();
  const e = new THREE.Euler().setFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(UPV, d.normalize()),
    "YXZ",
  );
  cyl(a[0], a[1], a[2], r1, r0, L, seg, c, pat, {
    rx: e.x,
    ry: e.y,
    rz: e.z,
    smooth: true,
  });
  ball(b[0], b[1], b[2], r1 * 1.02, c, pat, { ws: 10, hs: 7 });
}
export class Troll implements ActorEntity {
  id!: string;
  name!: string;
  title!: string;
  ug!: boolean;
  fixed!: boolean;
  talkable!: boolean;
  talking!: boolean;
  pose!: string;
  speed!: number;
  r!: number;
  b!: Building | null;
  f!: number;
  lineIdx!: number;
  mode!: string;
  t!: number;
  seed!: number;
  face!: number;
  _ph!: number;
  lines: string[];
  amb: string[];
  ambT: number;
  hx: number;
  hz: number;
  x: number;
  y: number;
  z: number;
  smoothY: number;
  home: ActorHome;
  root: THREE.Group;
  torso: THREE.Group;
  headG: THREE.Group;
  earR: THREE.Group;
  act?: string | null;
  spawn?: ActorSpawn | null;
  away?: boolean;
  gone?: boolean;
  ghost?: boolean;
  echo?: boolean;
  verb?: string;
  fixedTalk?: boolean;
  wp?: number[][] | null;
  wpi?: number;
  wait?: number;
  circle?: ActorCircle | null;
  follow?: number;
  followD?: number;
  sitY?: number;
  down?: boolean;
  hidden?: boolean;
  warmth!: number;
  warmthMax!: number;
  constructor(p: { x: number; y: number; z: number }) {
    Object.assign(this, {
      id: "troll",
      name: "Grumblethorn",
      title: "Troll · fast asleep",
      ug: true,
      fixed: true,
      talkable: true,
      talking: false,
      pose: "sit",
      speed: 0,
      r: 0.6,
      b: null,
      f: 0,
      lineIdx: 0,
      mode: "idle",
      t: rnd(0, 10),
      seed: rnd(0, 100),
      face: 0,
      _ph: 0,
    });
    this.lines = [
      "ZZZZzzzzz... *SNNNNRRRRK*... zzz...",
      "...mmmf... pumpkin pie... with a sheep on top... zzz...",
      "...five more... centuries... *snrk*... not the bridge... my bridge...",
      "(He rolls his tongue round a tusk, sighs enormously, and goes on snoring.)",
    ];
    this.amb = [
      "Zzzz...",
      "*SNNRRRK*",
      "...mmf... pumpkins...",
      "*snore*",
      "...sheep... friend...",
    ];
    this.ambT = 5;
    this.hx = p.x;
    this.hz = p.z;
    this.y = p.y;
    this.smoothY = p.y;
    this.x = p.x;
    this.z = p.z + 3.4; // where you stand to talk: by his feet
    this.home = { x: this.x, z: this.z, face: 0 };
    const pm = PART_MAT;
    setPART_MAT(charMatFree);
    const SK = 0x7d8c6a,
      BE = 0x98a47e,
      DK = 0x5c684c,
      FUR = 0x5a4630;
    const root = (this.root = new THREE.Group());
    // legs stretched out in front, loincloth, big flat feet
    partMesh(() => {
      for (const s of [-1, 1]) {
        limb([s * 0.5, 0.45, 0.2], [s * 0.72, 0.8, 1.5], 0.46, 0.37, SK);
        limb([s * 0.72, 0.8, 1.5], [s * 0.8, 0.36, 2.55], 0.35, 0.27, SK);
        ball(s * 0.82, 0.3, 2.8, 0.31, SK, PAT.NOISE, {
          sx: 1.15,
          sy: 0.75,
          sz: 1.5,
        });
        for (let k = -1; k <= 1; k++) {
          ball(s * 0.82 + k * 0.14, 0.42, 3.18, 0.09, DK, PAT.NOISE);
          cone(s * 0.82 + k * 0.14, 0.44, 3.24, 0.045, 0.1, 4, 0xd8d0b8, 0, {
            rx: PI / 2,
          });
        }
        ball(s * 0.74, 0.85, 1.55, 0.12, DK, PAT.NOISE); // knobbly knees
      }
      lathe(
        0,
        0.22,
        0.05,
        [
          [1.0, 0],
          [0.96, 0.28],
          [0.82, 0.62],
          [0.001, 0.62],
        ],
        12,
        FUR,
        PAT.NOISE,
        { sz: 0.9 },
      );
      torus(0, 0.82, 0.05, 0.8, 0.05, 4, 16, 0x3a2a1a, 0, {
        rx: PI / 2,
        sz: 0.9,
      });
      for (let i = 0; i < 5; i++)
        box(
          -0.6 + i * 0.3,
          0.24,
          0.92,
          0.22,
          0.42,
          0.06,
          shade(FUR, 0.85 + (i % 2) * 0.2),
          PAT.NOISE,
          { rx: 0.15 },
        );
    }, root);
    // torso (breathes), arms, necklace
    this.torso = partMesh(
      () => {
        ball(0, 0.45, 0.35, 0.82, BE, PAT.NOISE, {
          sx: 1.15,
          sy: 0.95,
          sz: 0.95,
        });
        ball(0, 1.2, -0.15, 0.95, SK, PAT.NOISE, {
          sx: 1.3,
          sy: 0.85,
          sz: 0.85,
        });
        ball(0, 1.6, -0.5, 0.72, DK, PAT.NOISE, { sx: 1.25 });
        for (const s of [-1, 1])
          ball(s * 1.05, 1.5, -0.25, 0.48, SK, PAT.NOISE);
        ball(0, 1.85, -0.05, 0.4, SK, PAT.NOISE);
        for (let i = 0; i < 9; i++) {
          const a = PI * 0.15 + (i / 8) * PI * 0.7;
          cone(
            Math.cos(a) * 0.5,
            1.68 - Math.sin(a) * 0.12,
            Math.sin(a) * 0.42,
            0.04,
            0.13,
            4,
            0xe8e0c8,
            0,
            { rx: PI },
          );
        }
        torus(0, 1.74, 0.0, 0.5, 0.025, 4, 16, 0x5a3a24, 0, {
          rx: PI / 2 + 0.25,
        });
        limb([-1.1, 1.4, -0.25], [-1.45, 0.45, 0.15], 0.3, 0.25, SK);
        limb([-1.45, 0.45, 0.15], [-1.52, -0.32, 0.75], 0.25, 0.2, SK);
        ball(-1.52, -0.36, 0.86, 0.3, SK, PAT.NOISE, {
          sx: 1.1,
          sy: 0.55,
          sz: 1.3,
        });
        for (let k = 0; k < 4; k++) {
          limb(
            [-1.66 + k * 0.1, -0.4, 1.05],
            [-1.7 + k * 0.11, -0.45, 1.3],
            0.065,
            0.06,
            SK,
          );
        }
        limb([1.1, 1.4, -0.25], [1.38, 0.55, 0.35], 0.3, 0.25, SK);
        limb([1.38, 0.55, 0.35], [0.58, 0.66, 0.98], 0.25, 0.21, SK);
        ball(0.42, 0.68, 1.04, 0.31, SK, PAT.NOISE, {
          sx: 1.25,
          sy: 0.7,
          sz: 1.1,
        });
        for (let i = 0; i < 6; i++)
          ball(
            rnd(-0.6, 0.6),
            rnd(0.6, 1.5),
            rnd(0.2, 0.6),
            rnd(0.05, 0.09),
            DK,
            PAT.NOISE,
          ); // warts
      },
      root,
      0,
      0.55,
      -0.1,
    );
    // head, drooped on his chest
    this.headG = partMesh(
      () => {
        ball(0, 0.3, 0.1, 0.56, SK, PAT.NOISE, { sx: 1.05, sy: 0.9 });
        box(0, 0.4, 0.5, 0.86, 0.16, 0.26, DK, PAT.NOISE, { rx: 0.2 });
        ball(0, 0.18, 0.7, 0.21, 0x8e8a6a, PAT.NOISE, { sy: 1.25, sz: 1.35 });
        ball(0.08, 0.28, 0.86, 0.05, DK, PAT.NOISE);
        ball(0, -0.02, 0.3, 0.46, SK, PAT.NOISE, {
          sx: 1.2,
          sy: 0.62,
          sz: 1.05,
        });
        for (const s of [-1, 1]) {
          cone(s * 0.25, 0.04, 0.68, 0.06, 0.24, 5, 0xe8e0c8, 0, { rx: -0.2 });
          box(s * 0.2, 0.31, 0.6, 0.16, 0.025, 0.03, 0x2a2018, 0, {
            rz: s * 0.15,
          });
        }
        for (let i = 0; i < 5; i++)
          cone(
            rnd(-0.25, 0.25),
            0.72,
            rnd(-0.25, 0.15),
            0.07,
            rnd(0.2, 0.35),
            4,
            0x3a3428,
            PAT.NOISE,
            { rx: rnd(-0.6, 0.2), rz: rnd(-0.5, 0.5) },
          );
        cone(-0.58, 0.3, 0.05, 0.14, 0.5, 5, SK, PAT.NOISE, { rz: 1.25 });
      },
      this.torso,
      0,
      1.98,
      0.05,
    );
    this.earR = partMesh(
      () => {
        cone(0, 0, 0, 0.14, 0.5, 5, SK, PAT.NOISE, { rz: -1.25 });
      },
      this.headG,
      0.58,
      0.3,
      0.05,
    );
    this.headG.rotation.set(0.52, 0, 0.22);
    setPART_MAT(pm);
    root.traverse((o: THREE.Object3D) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    root.position.set(p.x, p.y, p.z);
    scene.add(root);
    CHARS.push(this);
    addCircW(p.x, p.z - 0.15, 1.35, p.y - 0.5, p.y + 3.2);
    addColW(p.x, p.z + 1.75, 1.25, 1.25, 1, 0, p.y - 0.5, p.y + 1.2);
    for (const s of [-1, 1])
      addCircW(p.x + s * 1.6, p.z + 0.5, 0.45, p.y - 0.5, p.y + 1.2);
  }
  animate(dt: number): void {
    const t = (this.t += dt),
      ph = (t % 4.8) / 4.8;
    const b = Math.sin(ph * TAU - PI / 2) * 0.5 + 0.5;
    this.torso.scale.set(1 + b * 0.022, 1 + b * 0.03, 1 + b * 0.045);
    this.headG.rotation.x = 0.52 - b * 0.07 + Math.sin(t * 0.37) * 0.02;
    if (ph > 0.5 && this._ph <= 0.5 && this.root.visible) this.snore();
    this._ph = ph;
    const near = Math.hypot(player.x - this.x, player.z - this.z) < 4.5;
    this.earR.rotation.z =
      near && Math.sin(t * 1.9 + this.seed) > 0.75 ? Math.sin(t * 15) * 0.3 : 0;
    this.speed = 0;
  }
  snore(): void {
    const h = this.headG.getWorldPosition(_pv);
    for (let i = 0; i < 3; i++)
      PS.a.spawn(
        h.x + 0.1,
        h.y + 0.25 + i * 0.05,
        h.z + 0.75,
        0.08 + i * 0.05,
        0.45,
        0.05,
        2.6,
        0.16 + i * 0.07,
        0.34,
        _pc.set(0xc8d8ff),
        0.75,
        0,
        { shape: 2, ly: 1 },
      );
    if (R() < 0.35)
      for (let i = 0; i < 6; i++)
        PS.n.spawn(
          h.x + rnd(-0.2, 0.2),
          h.y - 0.1,
          h.z + 0.9,
          rnd(-0.3, 0.3),
          rnd(0.05, 0.2),
          rnd(0.4, 0.8),
          rnd(0.8, 1.4),
          0.12,
          0.45,
          _pc.set(0x9a8a72),
          0.35,
          0,
          { drag: 1.5, ly: 1 },
        );
  }
  head(out: THREE.Vector3 = new V3()): THREE.Vector3 {
    return out.set(this.hx, this.y + 3.0, this.hz + 0.45);
  }
}
