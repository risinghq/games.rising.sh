import * as THREE from "three";
import { TAU, rnd } from "../core/shared.js";
import { PAT } from "../core/materials/pattern-ids-uniforms.js";
import { ball, box, cyl } from "../core/geometry/primitives.js";
import { terrainH } from "../core/terrain/height-cache.js";
import { scene } from "../registry/scene.js";
import { UG } from "../under/state.js";
import { CUT } from "../systems/cutaway.js";
import { SPOTS } from "../registry/interaction.js";
import { UI } from "../registry/ui.js";
import { G, saveGame } from "../state.js";
import { AUDIO } from "../audio/audio.js";
import type { StoryID, StoryXYZ } from "../story/types-and-helpers.js";
import { HATS } from "../registry/items.js";
import type { StoryHatOpts } from "../world/shared-types-helpers.js";
import { HAT_OBJ, hatMesh, storyMat } from "../world/shared-types-helpers.js";

export function toadGeo(): void {
  ball(0, 0.09, 0, 0.13, 0x6a7a3a, PAT.NOISE, { sx: 1.2, sy: 0.75, sz: 1.0 });
  for (const s of [-1, 1]) {
    ball(s * 0.07, 0.17, 0.08, 0.04, 0x7a8a4a, 0);
    ball(s * 0.075, 0.185, 0.105, 0.018, 0x1a1a10, 0);
    box(s * 0.12, 0.02, 0.06, 0.08, 0.04, 0.06, 0x5a6a2a, 0);
  }
  box(0, 0.11, 0.135, 0.12, 0.012, 0.01, 0x3a3a1a, 0);
  cyl(0, 0.17, -0.02, 0.0, 0.05, 0.1, 6, 0x3a2a5a, 0); // a very small hat. Of course.
}
export function addHat(
  id: StoryID,
  p: StoryXYZ | null | undefined,
  o: StoryHatOpts = {},
): void {
  if (!p) return;
  const m: THREE.Mesh = new THREE.Mesh(
    hatMesh(o.c),
    o.ug ? storyMat.free : storyMat.surf,
  );
  if (o.hidden) {
    // hidden hats only show under Reveal: re-tag the pattern so the shader hides them
    const pd = m.geometry.getAttribute("pd");
    for (let i = 0; i < pd.count; i++) pd.setX(i, pd.getX(i) + 100);
    pd.needsUpdate = true;
  }
  m.position.set(p.x, p.y, p.z);
  m.rotation.y = rnd(0, TAU);
  m.castShadow = true;
  if (o.ug) m.userData.ug = true;
  scene.add(m);
  HAT_OBJ[id] = {
    mesh: m,
    x: p.x,
    y: p.y,
    z: p.z,
    b: o.b || null,
    f: o.f ?? 0,
    ug: !!o.ug,
    hidden: !!o.hidden,
  };
  SPOTS.push({
    id: "hat_" + id,
    x: p.x,
    y: p.y - 0.6,
    z: p.z,
    ug: !!o.ug,
    verb: "Pick up",
    name: () => HATS.find((h) => h.id === id)!.name,
    title: "one of Orrin’s hats",
    when: () =>
      !G.hats.includes(id) &&
      (!o.hidden || !!G.flags.sawInvisible) &&
      (!o.b || (CUT.b === o.b && CUT.f === o.f)),
    act: () => {
      AUDIO.chime?.(3);
      giveHat(id);
    },
  });
}
export function hideHat(id: StoryID): void {
  const h = HAT_OBJ[id];
  if (!h) return;
  if (h.mesh.parent) h.mesh.parent.remove(h.mesh);
}

const HAT_FLAME_BONUS = 1;

// Each hat is a one-time find that stretches the lantern's flame.
export function giveHat(id: StoryID): void {
  if (G.hats.includes(id)) return;
  G.hats.push(id);
  G.flameMax += HAT_FLAME_BONUS;
  G.flame = Math.min(G.flameMax, G.flame + HAT_FLAME_BONUS);
  const hat = HATS.find((candidate) => candidate.id === id);
  if (!hat) return;
  UI.toast(
    `Orrin’s hat (${G.hats.length}/${HATS.length})`,
    `${hat.name} — ${hat.note}. Your lantern holds a little more flame.`,
    "spark",
  );
  hideHat(id);
  saveGame();
}
export function updateHats(t: number): void {
  for (const id in HAT_OBJ) {
    const h = HAT_OBJ[id]!;
    if (
      h.worn ||
      !h.mesh.parent ||
      h.mesh.parent !== scene ||
      h.y === undefined ||
      h.x === undefined
    )
      continue;
    let vis = h.ug ? UG.ugShown : !UG.surfHidden;
    if (h.b && CUT.enabled && CUT.b === h.b && (h.f ?? 0) > CUT.f) vis = false;
    h.mesh.visible = vis;
    if (vis) {
      h.mesh.position.y = h.y + Math.sin(t * 2 + h.x) * 0.03;
      h.mesh.rotation.y += 0.004;
    }
  }
}
export function dropHats(x: number, z: number): void {
  // the Hollow's three hats tumble out of it when it falls
  ["worry1", "worry2", "worry3"].forEach((id, i) => {
    if (G.hats.includes(id)) return;
    const a = (i * TAU) / 3 + 0.4,
      px = x + Math.cos(a) * 2.2,
      pz = z + Math.sin(a) * 2.2;
    addHat(id, { x: px, y: terrainH(px, pz) + 0.05, z: pz }, { c: 0x14101c });
  });
}
