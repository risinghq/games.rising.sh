// Scratch gallery: candidate new models for the Raptor (too like the Lancer: both were team-edged
// deltas), the Lancer (should read as a hover tank), the Hornet (a big Scout: four rotors) and the
// Flak Crawler (the same tracked hull as the Stinger and Mastodon: only the turret tells them apart)
// and the Mortar (blue mudguards down both sides of a grey box, like the tanks, its tube a stub from above).
// `npm run dev`, then /tools/unit-alts.html. A unit is a design id below, or a UnitKind for today's model.
//   ?view=lineup&kind=<k>      today's model and every candidate for raptor|lancer|hornet|flak-crawler|mortar, its neighbours behind
//   ?view=roster&kind=<k>      one row per candidate, among the units it must not be mistaken for
//   ?view=close&d=<unit>       one model up close, blue and red (?face=rad ?pitch=deg ?zoom=)
//   ?view=battle&lancer=<unit>&raptor=<unit>&hornet=<unit>   a mixed skirmish at play zoom (&flak=, &mortar=<unit> add those)
//   ?view=duel&d=<unit>        Lancers on the ground with three of <unit> overhead
// Screenshots: progress-shots/unit-alts/. Picked and now in models.ts: Raptor B (twin-boom), Lancer L1
import * as THREE from "three";
import { Stage } from "../../src/game/three/stage";
import { TEAMS, type ModelDef } from "../../src/game/three/model-kit";
import { instance, unitDef, unitScale } from "../../src/game/three/models";
import type { UnitKind } from "../../src/sim/types";
import { UNITS } from "../../src/sim/balance";
import type { Kind } from "./parts";
import { DESIGNS } from "./designs";

// --------------------------------------------------------------- scene ---

const q = new URLSearchParams(location.search);
const view = q.get("view") ?? "lineup";
const stage = new Stage(
  document.getElementById("game")!,
  Math.min(2, devicePixelRatio),
);
stage.setBiome((q.get("biome") as "temperate") ?? "temperate");
// (the stage turns shadows off on software GL: back on, they show who's flying)
const st = stage as unknown as {
  renderer: THREE.WebGLRenderer;
  sun: THREE.DirectionalLight;
};
st.renderer.shadowMap.enabled = true;
st.sun.castShadow = true;
st.renderer.setPixelRatio(Number(q.get("dpr") ?? 1));
stage.resize();
const plate = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 60),
  new THREE.MeshLambertMaterial({ color: q.get("ground") ?? "#5b6b3a" }),
);
plate.rotation.x = -Math.PI / 2;
plate.receiveShadow = true;
stage.scene.add(plate);

const AIR_H = 1.35;
const HOVER_H = 0.12;
const AIR = new Set<string>([
  "scout",
  "wasp",
  "raptor",
  "hornet",
  "mender",
  "condor",
]);
/** Each candidate at its unit's size on the map: longest side in tiles (models.ts UNIT_SIZE), with the 1.12 bump. */
const SIZE: Record<Kind, number> = {
  raptor: 1.15,
  lancer: 1.05,
  hornet: 1.5,
  "flak-crawler": 1.0,
  mortar: 1.15,
};
const design = (id: string) => DESIGNS.find((d) => d.id === id);
const defs = new Map<string, ModelDef>();
function designDef(id: string, f: "blue" | "red"): ModelDef {
  const key = `${id}/${f}`;
  let d = defs.get(key);
  if (!d) {
    d = design(id)!.make(TEAMS[f]);
    defs.set(key, d);
  }
  return d;
}
function designScale(id: string): number {
  const d = designDef(id, "blue");
  const box = d.hull.boundingBox!.clone();
  if (d.turret)
    box.union(
      d.turret.boundingBox!.clone().translate(new THREE.Vector3(...d.mount)),
    );
  return (
    (SIZE[design(id)!.kind] * 1.12) /
    Math.max(box.max.x - box.min.x, box.max.z - box.min.z)
  );
}
/** A candidate's name, or today's unit's. */
const nameOf = (id: string) => design(id)?.name ?? UNITS[id as UnitKind].name;

const labels: { el: HTMLDivElement; at: THREE.Vector3 }[] = [];
function label(text: string, sub: string, at: THREE.Vector3): void {
  const el = document.createElement("div");
  el.className = "lbl";
  el.innerHTML = `<b>${text}</b>${sub ? `<span>${sub}</span>` : ""}`;
  document.body.appendChild(el);
  labels.push({ el, at });
}

const spinning: { obj: THREE.Object3D; axis: "y" | "z"; speed: number }[] = [];
/** Place a unit (a candidate id, or a UnitKind for today's model) at its height: flying, hovering or grounded. */
function place(
  id: string,
  f: "blue" | "red",
  x: number,
  z: number,
  face: number,
  bank = 0,
): THREE.Group {
  const d = design(id);
  const kind = (d ? d.kind : id) as UnitKind;
  const inst = instance(d ? designDef(id, f) : unitDef(kind, f));
  inst.root.scale.setScalar(d ? designScale(id) : unitScale(kind));
  const air = AIR.has(kind);
  inst.root.position.set(x, air ? AIR_H : kind === "lancer" ? HOVER_H : 0, z);
  inst.body.rotation.set(air ? -0.08 : 0, -face, bank);
  if (inst.turret) inst.turret.rotation.y = 0.35;
  spinning.push(...inst.rotors);
  stage.scene.add(inst.root);
  return inst.root;
}
/** Label a placed unit just below it on screen. */
const box = new THREE.Box3();
function labelUnder(root: THREE.Object3D, text: string, sub = ""): void {
  box.setFromObject(root);
  label(
    text,
    sub,
    new THREE.Vector3(root.position.x, box.min.y, box.max.z + 0.15),
  );
}

let center: [number, number] = [0, 0];
const factions = (q.get("faction") ?? "blue").split(",") as ("blue" | "red")[];
const kind = (q.get("kind") ?? "raptor") as Kind;
const cands = [
  kind as string,
  ...DESIGNS.filter((d) => d.kind === kind).map((d) => d.id),
];
const raptorPick = q.get("raptor") ?? "lightning";
const face = Number(q.get("face") ?? 0.35);
if (view === "lineup") {
  // its neighbours today behind, then today's model and every candidate
  const NEIGHBOURS: Record<Kind, string[]> = {
    raptor: ["lancer", "wasp"],
    lancer: ["stinger", "flak-crawler", "mastodon"],
    hornet: ["scout", "condor", "mender"],
    "flak-crawler": ["stinger", "mastodon", "lancer"],
    mortar: ["stinger", "flak-crawler", "harvester"],
  };
  const f = factions[0]!;
  const sp = kind === "hornet" ? 2.7 : 2.4;
  const mid = ((cands.length - 1) * sp) / 2;
  NEIGHBOURS[kind].forEach((id, i, all) => {
    const r = place(id, f, mid + (i - (all.length - 1) / 2) * sp, 0, face);
    labelUnder(r, nameOf(id), "today");
  });
  cands.forEach((id, i) => {
    const r = place(id, f, i * sp, 3.4, face);
    labelUnder(r, design(id) ? nameOf(id) : `${nameOf(id)} — today`);
  });
  center = [mid, 1.8];
} else if (view === "roster") {
  // one row per candidate, among the units it must not be mistaken for ("*" the candidate, "@raptor" the Raptor pick)
  const ROSTER: Record<Kind, string[]> = {
    raptor: ["lancer", "scout", "wasp", "*", "hornet", "mender", "condor"],
    lancer: [
      "stinger",
      "flak-crawler",
      "mortar",
      "mastodon",
      "*",
      "harvester",
      "@raptor",
    ],
    hornet: ["scout", "wasp", "@raptor", "*", "mender", "condor"],
    "flak-crawler": [
      "stinger",
      "*",
      "mastodon",
      "lancer",
      "mortar",
      "harvester",
    ],
    mortar: ["stinger", "flak-crawler", "*", "mastodon", "lancer", "harvester"],
  };
  const cols = ROSTER[kind];
  const ground =
    kind === "lancer" || kind === "flak-crawler" || kind === "mortar";
  const sp = kind === "hornet" ? 1.95 : ground ? 1.6 : 1.75;
  const rowH = kind === "hornet" ? 2.3 : 2.1;
  const f = factions[0]!;
  cands.forEach((id, r) => {
    const z = r * rowH;
    cols.forEach((c, i) =>
      place(
        c === "*" ? id : c === "@raptor" ? raptorPick : c,
        f,
        i * sp,
        z,
        0.3,
      ),
    );
    label(
      design(id) ? nameOf(id) : `${nameOf(id)} — today`,
      "",
      new THREE.Vector3(-sp * 0.95, ground ? 0 : AIR_H, z + 0.1),
    );
  });
  cols.forEach((c, i) => {
    const id = c === "*" ? kind : c === "@raptor" ? raptorPick : c;
    const n =
      c === "@raptor"
        ? design(raptorPick)
          ? "Raptor (B)"
          : "Raptor"
        : nameOf(id);
    label(
      n,
      "",
      new THREE.Vector3(
        i * sp,
        AIR.has(design(id)?.kind ?? id) ? AIR_H : 0,
        -1.05,
      ),
    );
  });
  center = [
    ((cols.length - 1) * sp) / 2 - 0.6,
    ((cands.length - 1) * rowH) / 2,
  ];
} else if (view === "close") {
  const id = q.get("d") ?? "raptor";
  const roots = factions.map((f, fi) =>
    place(
      id,
      f,
      fi * Number(q.get("gap") ?? 1.9),
      0,
      Number(q.get("face") ?? 2.5),
    ),
  );
  center = [
    ((factions.length - 1) * Number(q.get("gap") ?? 1.9)) / 2,
    -roots[0]!.position.y - 0.1,
  ];
} else if (view === "duel") {
  // Lancers (or a Lancer candidate) on the ground, three aircraft over them, then the same the other way round
  const g = q.get("ground") ?? "lancer";
  const a = q.get("air") ?? "raptor";
  const spots: [number, number, number][] = [
    [-1.1, 0.9, 0.2],
    [0.3, 1.5, -0.1],
    [1.3, 0.4, 0.4],
  ];
  const air: [number, number, number][] = [
    [-0.6, -0.4, 2.9],
    [0.8, 0.1, 3.3],
    [1.9, -1.1, 3.0],
  ];
  const f0 = factions[0]!;
  const f1 = (factions[1] ?? (f0 === "blue" ? "red" : "blue")) as
    | "blue"
    | "red";
  for (const [x, z, r] of spots) place(g, f0, x, z, r);
  for (const [x, z, r] of air) place(a, f1, x, z, r, 0.2);
  for (const [x, z, r] of spots) place(g, f1, x + 4.6, z - 0.6, r + 2.9);
  for (const [x, z, r] of air) place(a, f0, x + 4.6, z - 0.1, r - 3.0, -0.2);
  center = [2.3, 0.6];
} else if (view === "battle") {
  // a mixed skirmish: blue pushing north-east, red coming the other way, both air forces overhead
  const L = q.get("lancer") ?? "lancer";
  const R = q.get("raptor") ?? "raptor";
  const H = q.get("hornet") ?? "hornet";
  // (aircraft sit south of their ground units: at altitude they show about a tile further north)
  const units: [string, number, number][] = [
    [L, 0.0, 3.6],
    [L, 1.4, 4.2],
    [L, 0.8, 2.6],
    ["stinger", 2.6, 3.4],
    ["stinger", -1.0, 4.4],
    ["mastodon", 2.3, 5.1],
    [R, 2.8, 1.4],
    [R, 4.2, 2.0],
    [H, 0.4, 0.7],
    ["scout", 4.7, 0.5],
    ["condor", -1.5, 1.8],
  ];
  // Flak Crawlers (today's or a candidate) behind the tanks, when asked for…
  const F = q.get("flak");
  if (F) units.push([F, 0.6, 5.5], [F, 3.7, 4.3]);
  // and Mortars (today's or a candidate) at the back
  const M = q.get("mortar");
  // (beside the Flak Crawlers, when they're out too)
  if (M) units.push([M, -2.0, 3.1], F ? [M, 4.8, 5.2] : [M, 3.5, 4.7]);
  for (const [id, x, z] of units) {
    place(id, "blue", x, z, 0.75, 0.15);
    place(id, "red", 11 - x, 5.2 - z, 0.75 + Math.PI, -0.15);
  }
  center = [5.5, 2.2];
}

stage.rig.bounds = { x0: -100, y0: -100, x1: 100, y1: 100 };
const pitch = q.get("pitch");
if (pitch !== null)
  stage.rig.pitchFor = () => THREE.MathUtils.degToRad(Number(pitch));
stage.rig.zoom = Number(
  q.get("zoom") ??
    (view === "close" ? 160 : view === "battle" || view === "duel" ? 50 : 60),
);
// (close-ups look at the model, not the ground under it)
if (view === "close")
  center[1] = center[1] / Math.tan(stage.rig.pitchFor(stage.rig.zoom));
stage.rig.centerOn(
  Number(q.get("x") ?? center[0]),
  Number(q.get("y") ?? center[1]),
);

const v = new THREE.Vector3();
let last = performance.now();
const loop = () => {
  const now = performance.now();
  const dt = q.has("still") ? 0 : Math.min(50, now - last);
  last = now;
  for (const r of spinning) r.obj.rotation[r.axis] += (r.speed * dt) / 1000;
  stage.render();
  for (const l of labels) {
    v.copy(l.at).project(stage.rig.camera);
    l.el.style.left = `${((v.x + 1) / 2) * innerWidth}px`;
    l.el.style.top = `${((1 - v.y) / 2) * innerHeight}px`;
  }
  requestAnimationFrame(loop);
};
loop();
addEventListener("resize", () => stage.resize());
(window as unknown as { ready: boolean }).ready = true;
