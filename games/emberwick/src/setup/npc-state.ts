import { PI } from "../core/shared.js";
import { addCircW } from "../core/physics.js";
import { terrainH } from "../core/terrain/height-cache.js";
import { SITES } from "../regions/region-types-paths.js";
import { CHARS } from "../chars/models/parts.js";
import { PARTY } from "../registry/placement.js";
import { G, q } from "../state.js";
import type { StoryCharacter, StoryID } from "../story/types-and-helpers.js";
import { EL, N } from "../story/types-and-helpers.js";
import type { StoryField } from "../world/shared-types-helpers.js";
import {
  HAT_OBJ,
  STORY,
  face,
  goHome,
  putAt,
} from "../world/shared-types-helpers.js";
import { carryShow, placeToadHome } from "./carryables.js";

// ---- where everyone should be, given how far the night has gone -----------------------------------------------------------------
export const FIELD = (): StoryField => ({
  x: SITES.sheaf.x,
  z: SITES.sheaf.z,
  bx: SITES.bonfire.x,
  bz: SITES.bonfire.z,
});
const FIELD_CROWD: [StoryID, number, number][] = [
  // [id, dx, dz] from the Last Sheaf, south of it, facing the bonfire
  ["marta", -3.0, 3.6],
  ["hilda", -1.6, 3.4],
  ["agnes", 0.0, 3.6],
  ["mira", 1.5, 3.4],
  ["bess", 3.0, 3.7],
  ["pell", 4.4, 3.4],
  ["wil", -3.6, 5.0],
  ["pip", -2.4, 4.9],
  ["nell", -1.5, 5.1],
  ["greta", -0.3, 5.0],
  ["tobias", 1.0, 5.1],
  ["wren", 2.2, 4.9],
  ["hob", 3.5, 5.0],
  ["ned", 4.8, 5.1],
  ["lyle", -3.0, 6.4],
  ["fennick", -1.6, 6.5],
  ["quill", -0.2, 6.3],
  ["tamsin", 1.2, 6.5],
  ["dunstan", 2.6, 6.4],
  ["basil", 4.0, 6.5],
];
export function placeFieldCrowd(): void {
  const F = FIELD(),
    mx = (F.x + F.bx) / 2,
    mz = F.z - 1;
  for (const [id, dx, dz] of FIELD_CROWD) {
    const c = N(id);
    if (!c) continue;
    if (id === "basil" && q("basil") < 1) {
      c.away = true;
      continue;
    }
    const x = F.x + dx + 2,
      z = F.z + dz + 1; // a step back from the bonfire, so the front row can be talked to from the front
    putAt(c, x, z, Math.atan2(mx - x, mz - z), { act: null });
  }
  const th = N("thom");
  if (th) {
    putAt(th, F.bx - 1.7, F.bz + 0.8, 0, { act: "warm" });
    face(th, { x: F.bx, z: F.bz });
  }
  // Rook holds the cave road until his errand is done ("if they get past me they get to the Long Field"); the finale fetches him
  const rk = N("rook"),
    w = q("watch");
  if (rk && (w < 0 || w >= 4 || q("main") >= 15))
    putAt(rk, F.bx + 0.4, F.bz + 2.2, -PI * 0.75, { act: "spear" });
  const o = N("orrin");
  if (o) {
    putAt(o, F.x + 3.4, F.z - 2.2, -PI / 2, { act: null });
    o.talkable = true;
  }
}
export function applyNPCState(): void {
  const m = q("main");
  for (const c of CHARS)
    if (!PARTY.some((p) => p === c) && c.spawn && c.id !== "troll" && !c.echo)
      goHome(c);
  const rook = N("rook"),
    orrin = N("orrin"),
    ada = N("ada");
  if (m >= 6 && m < 15 && !G.ending && rook)
    putAt(rook, SITES.watch.x + 2.4, SITES.watch.z + 4.3, PI, { act: "spear" });
  if (orrin) {
    if (G.ending) {
      putAt(orrin, -29.2, -24.6, 0, { act: null });
      orrin.talkable = true;
    } else if (m >= 14) {
      const F = FIELD();
      putAt(orrin, F.x + 2.6, F.z - 3.2, -PI / 2, { act: null });
      orrin.talkable = true;
    } else {
      orrin.talkable = false;
      putAt(orrin, SITES.cocoon.x, SITES.cocoon.z, PI * 0.9, { pose: "kneel" });
    }
  }
  if (ada) {
    ada.away = !G.flags.adaMet;
  }
  if (m >= 14 && !G.ending) placeFieldCrowd();
  // the troll
  const tr = N("troll");
  if (tr) {
    if (G.flags.trollAwake) trollAwakePose(tr);
    if (G.flags.trollAwake && m >= 15 && !G.ending) trollToField(tr);
  }
  // the toad, the cat
  if (q("toad") >= 2) {
    placeToadHome();
  } else if (q("toad") === 1 && STORY.toad) STORY.toad.visible = false;
  if (STORY.homeCat) STORY.homeCat.hidden = q("cat") < 3;
  if (STORY.cat && q("cat") >= 2) {
    STORY.cat.root.visible = false;
    STORY.cat.gone = true;
  }
  if (G.carry) carryShow(G.carry);
  else carryShow(null);
  if (STORY.cocoon) STORY.cocoon.visible = m < 14;
  // Elowen has gone into the wood in two of the endings
  const el = EL();
  if (el) el.away = G.ending === "old" || G.ending === "wick";
}
export function trollAwakePose(tr: StoryCharacter): void {
  tr.awake = true;
  tr.title = "Troll · awake";
  tr.amb = ["Hrrm.", "Duchess. Sit.", "*yawns enormously*"];
  if (tr.headG) tr.headG.rotation.set(0.05, 0, 0.05);
  if (
    HAT_OBJ.diplomacy &&
    HAT_OBJ.diplomacy.worn &&
    G.hats.includes("diplomacy")
  ) {
    HAT_OBJ.diplomacy.mesh.parent?.remove(HAT_OBJ.diplomacy.mesh);
    HAT_OBJ.diplomacy.worn = false;
  }
}
export function trollToField(tr: StoryCharacter): void {
  const F = FIELD(),
    x = F.x - 13.6,
    z = F.z - 8.2,
    y = terrainH(x, z);
  tr.root.position.set(x, y, z);
  tr.root.rotation.y = 0.9;
  tr.hx = x;
  tr.hz = z;
  tr.y = y;
  tr.smoothY = y;
  tr.x = x + 2.2;
  tr.z = z + 2.6;
  tr.ug = false;
  tr.home = { x: tr.x, z: tr.z, face: 0 };
  if (!tr.fieldCol) tr.fieldCol = addCircW(x, z, 1.6, y - 0.5, y + 3);
}
