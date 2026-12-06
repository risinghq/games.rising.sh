import * as THREE from "three";
import { GantryView, type GoliathHost } from "../game/render/goliath";
import {
  buildingDef,
  instance,
  modelMesh,
  rubbleGeometry,
  unitScale,
} from "../game/three/models";
import { GoliathRig } from "../game/three/goliath";
import { setVariant } from "../game/three/materials";
import { Ease } from "../game/three/tween";
import { BUILDINGS, TICK_RATE, UNITS } from "../sim/balance";
import type { Building, BuildingKind, Faction } from "../sim/types";
import { IDLE_POSE } from "./goliath";
import type { Glows } from "./glows";
import { shots, smooth, v3, type Model } from "./model";

const TOTAL = UNITS.goliath.buildTime * TICK_RATE;
/** The Gantry's Build Goliath loop (s): the build sped up, the rollout as the game plays it, a pause. */
const G_BUILD = 16;
const G_ROLL = 5;
const G_CYCLE = G_BUILD + G_ROLL + 1.5;
/** The deck a Goliath stands on, on the Gantry's cradle (render/goliath.ts CRADLE_H). */
const CRADLE_H = 0.285;

/** A building: idle, going up, damaged and smoking, rubble; turrets aiming and firing; the Radar sweeping; the Gantry at work. */
export function building(kind: BuildingKind, f: Faction, glows: Glows): Model {
  const st = BUILDINGS[kind];
  const root = new THREE.Group();
  const m = instance(buildingDef(kind, f));
  root.add(m.root);
  const rubble = modelMesh(rubbleGeometry(st.size, 1));
  rubble.visible = false;
  root.add(rubble);
  const armed = st.targets !== "none";
  const anims = [
    ...(kind === "radar" ? ["Sweep"] : []),
    ...(kind === "gantry" ? ["Build Goliath"] : []),
    ...(armed && m.turret ? ["Aim"] : []),
    ...(armed ? ["Fire"] : []),
    "Idle",
    "Construct",
    "Damaged",
    "Rubble",
  ];
  let variant = "normal";
  let face = 0;
  let recoil = 0;
  const fire = shots();
  const puffs = shots();
  let raised = -1;

  const gantry = kind === "gantry" ? gantryShow(f, m, root, glows) : null;

  /** Construct: it rises from the ground in a puff of dust (render/entities.ts createBuilding). */
  const rise = (t: number) => {
    const c = Math.floor(t / 3);
    const k = Ease.backOut(Math.min(1, (t % 3) / 0.48));
    m.root.scale.set(0.9 + 0.1 * k, Math.max(0.05, k), 0.9 + 0.1 * k);
    if (c === raised) return;
    raised = c;
    for (let i = 0; i < 10; i++)
      glows.smoke(
        v3.set(
          (Math.random() - 0.5) * st.size,
          0.1,
          (Math.random() - 0.5) * st.size,
        ),
        0.45,
        0x8a7453,
        0.5,
        1.1,
      );
  };
  /** Damaged: smoke rising off the roof. */
  const smoke = () => {
    const x = (Math.random() - 0.5) * st.size * 0.5;
    const z = (Math.random() - 0.5) * st.size * 0.5;
    glows.smoke(
      v3.set(x, m.def.height * (0.5 + Math.random() * 0.4), z),
      0.35 + st.size * 0.1,
      0x2c2a28,
      0.6,
      1.8,
    );
  };
  /** The turret's heading: the Radar's sweep, or easing toward its aim. */
  const turn = (anim: string, t: number, dt: number) => {
    let aimAt = face;
    if (anim === "Aim")
      aimAt = [0.9, -0.7, 0.25, -1.5, 2.4][Math.floor(t / 2.2) % 5]!;
    if (anim === "Fire") aimAt = 0.35;
    if (kind === "radar") face += anim === "Sweep" ? dt * (1000 / 900) : 0; // (the game's sweep: a radian every 0.9 s)
    else face += (aimAt - face) * (1 - Math.exp(-dt * 4));
  };
  /** One shot: the muzzle flash, and the SAM's launch smoke. */
  const shoot = () => {
    recoil = 1;
    const from = m.turret ?? m.body;
    from.updateWorldMatrix(true, false);
    glows.flash(
      from.localToWorld(v3.set(...m.def.muzzle)),
      kind === "sam-site" ? 0.6 : 0.4,
    );
    if (kind === "sam-site") glows.smoke(v3.clone(), 0.3, 0xdedad3, 0.5, 1);
  };
  /** The turret on its mount, turned to its heading and pushed back by the recoil. */
  const kick = (turret: THREE.Object3D) => {
    const back = recoil * 0.05;
    const at = m.def.mount;
    turret.rotation.y = -face;
    turret.position.set(
      at[0] - Math.sin(face) * back,
      at[1],
      at[2] + Math.cos(face) * back,
    );
  };

  return {
    root,
    anims,
    step(anim, t, dt) {
      const v = anim === "Damaged" ? "damaged" : "normal";
      if (v !== variant) setVariant(m.root, (variant = v) as "normal");
      m.root.visible = anim !== "Rubble";
      rubble.visible = anim === "Rubble";
      if (anim === "Construct") rise(t);
      else m.root.scale.setScalar(1);
      if (anim === "Damaged" && puffs(t, 0.22)) smoke();
      if (m.turret) turn(anim, t, dt);
      if (anim === "Fire" && fire(t, Math.max(0.3, st.shotInterval ?? 0.5)))
        shoot();
      recoil = Math.max(0, recoil - dt * 6);
      if (m.turret) kick(m.turret);
      if (gantry) gantryStep(gantry, anim, t, dt);
      return [0, 0];
    },
  };
}

/** The Gantry's build, played through the game's own GantryView with a stand-in for the sim's side of it. */
interface GantryShow {
  view: GantryView;
  b: {
    id: number;
    faction: Faction;
    queue: { kind: string; remaining: number }[];
  };
  head: { kind: string; remaining: number } | null;
  rig: GoliathRig;
  rolled: boolean;
}

function gantryShow(
  f: Faction,
  m: ReturnType<typeof instance>,
  root: THREE.Group,
  glows: Glows,
): GantryShow {
  const at = (p: { x: number; y: number; h: number }) => v3.set(p.x, p.h, p.y);
  const host = {
    world: { tick: 0, powers: { stunned: new Map() } },
    fx: {
      weld: (p: { x: number; y: number; h: number }, n = 4) => {
        for (let i = 0; i < n; i++) {
          const q = at(p).add(
            new THREE.Vector3(
              (Math.random() - 0.5) * 0.12,
              (Math.random() - 0.5) * 0.12,
              (Math.random() - 0.5) * 0.12,
            ),
          );
          glows.flash(
            q,
            0.08 + Math.random() * 0.1,
            0xfff0c0,
            0.08 + Math.random() * 0.12,
          );
        }
      },
      steam: (p: { x: number; y: number; h: number }) =>
        glows.smoke(at(p), 0.3, 0xf0f4f8, 0.5, 1.2),
      sound: () => {},
    },
  } as unknown as GoliathHost;
  const b = { id: 1, faction: f, queue: [] };
  const rig = new GoliathRig(f);
  rig.root.scale.setScalar(unitScale("goliath"));
  rig.root.rotation.y = Math.PI;
  rig.root.visible = false;
  root.add(rig.root);
  return {
    view: new GantryView(host, m, b as unknown as Building, 0, 0, 0),
    b,
    head: null,
    rig,
    rolled: false,
  };
}

/** The Gantry at time `t` of its animation: a build counting down, then the Goliath walking off. */
function gantryStep(g: GantryShow, anim: string, t: number, dt: number): void {
  const c = anim === "Build Goliath" ? t % G_CYCLE : -1;
  feedQueue(g, c);
  if (c >= G_BUILD) walkOff(g, c, dt);
  else if (anim !== "Build Goliath") g.rig.root.visible = false;
  g.view.update(g.b as unknown as Building, dt * 1000, 0, true);
}

/** While it builds, a fresh build each loop: the sim's queue counting down its ticks. */
function feedQueue(g: GantryShow, c: number): void {
  if (c >= 0 && c < G_BUILD) {
    if (!g.head || c < 0.1) g.head = { kind: "goliath", remaining: TOTAL };
    g.head.remaining = TOTAL * (1 - c / G_BUILD);
    g.b.queue = [g.head];
    g.rolled = false;
    g.rig.root.visible = false;
  } else {
    g.b.queue = [];
    g.head = null;
  }
}

/** Finished: it walks off the cradle while the arms swing clear. */
function walkOff(g: GantryShow, c: number, dt: number): void {
  if (!g.rolled) {
    g.rolled = true;
    g.view.rollout();
  }
  const roll = c - G_BUILD;
  const walking = roll > 0.7 && roll < 3.6;
  const z = Math.min(2.9, Math.max(0, roll - 0.7) * UNITS.goliath.speed);
  g.rig.root.visible = true;
  g.rig.root.position.set(0, CRADLE_H * (1 - smooth((z - 1.1) / 0.5)), z);
  g.rig.update({
    ...IDLE_POSE,
    dt: dt * 1000,
    speed: walking ? UNITS.goliath.speed : 0,
  });
}
