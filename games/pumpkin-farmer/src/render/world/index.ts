// The static diorama and its ambient animation. Each module in this folder builds one part of the scene; createWorld
// hands them a Stage, collects what they return and drives them every frame.
//
// Ported from aesthetics/prototype-1.html as of commit fe9c2cd. Changes from the prototype:
// - The 7 patch rows, the giant, its leaves, sail cloth and sign are dynamic and live in render/patch.js
//   and render/giant.js. The looping demo walkers are gone (the season slice adds families).
// - Tappable "hero" objects (barn, stand, hives, scarecrow, lighthouse, boat, scale) are merged in their
//   own local groups so they can squash-and-stretch on tap; everything else merges into one mesh per
//   material bucket (see kit.mergeStatic). Glows and fog puffs are billboards (one draw call each).
// - Each section draws from its own seeded stream, so the corn maze matches the prototype exactly
//   and editing one section never reshuffles another. The only shared stream is maze.mazeStream, which the
//   tile's ground colours continue.
import * as THREE from "three";
import { PI, clamp, mergeStatic } from "../kit.js";
import type { State } from "../../sim/types.js";
import type { Kit } from "../types.js";
import type { N5, Stage } from "./stage.js";
import { heightAt, pathDist } from "./terrain.js";
import { mazeWallAt, buildCorn } from "./maze.js";
import { sailCorners } from "./placements.js";
import { blocked } from "./obstacles.js";
import { buildTile } from "./tile.js";
import { buildStrata } from "./strata.js";
import { SEA_Y, buildSea } from "./sea.js";
import { buildBarn } from "./barn.js";
import { DEFAULT_FARM_NAME, buildStand, buildWagon } from "./stand.js";
import { buildScale } from "./scale.js";
import {
  buildHay,
  buildFences,
  buildSailPosts,
  buildScarecrow,
  buildCypresses,
} from "./farmyard.js";
import {
  buildLighthouse,
  buildDock,
  buildBoat,
  buildShoreDetail,
} from "./coast.js";
import { HIVES_AT, buildHives, buildMeadow, buildBees } from "./hives.js";
import {
  buildJacks,
  buildLanterns,
  buildStringLights,
  buildNightLights,
} from "./lights.js";
import { buildBeam, buildStars, buildGlows } from "./night-sky.js";
import { buildFogPuffs } from "./fog-puffs.js";
import { buildWhale } from "./whale.js";

export { SAIL, sailY } from "./placements.js";

const TOY_IDS = ["scarecrow", "lighthouse", "boat"] as const;
const TOY_SECONDS = 1.1;
const MAX_HIVES = 6;

function createStage(
  root: THREE.Group,
  heroes: Record<string, THREE.Group>,
  glows: N5[],
): Stage {
  return {
    root,
    statics: new THREE.Group(),
    hero(id, x, y, z, ry = 0) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      g.name = id;
      heroes[id] = g;
      root.add(g);
      return g;
    },
    glow(x, y, z, size, strength = 1) {
      glows.push([x, y, z, size, strength]);
    },
  };
}

export function createWorld(K: Kit) {
  const root = new THREE.Group();
  root.name = "world";
  K.scene.add(root);
  const heroes: Record<string, THREE.Group> = {},
    glows: N5[] = [];
  const stage = createStage(root, heroes, glows);

  const { paintRow } = buildTile(stage);
  buildStrata(stage);
  const sea = buildSea(stage);
  const barn = buildBarn(stage);
  const { sign: standSign } = buildStand(stage);
  const wagon = buildWagon(stage);
  const scale = buildScale(stage);
  buildCorn(stage);
  buildHay(stage);
  buildFences(stage);
  buildSailPosts(stage);
  buildCypresses(stage);
  const { hat: scarecrowHat } = buildScarecrow(stage);
  const lighthouse = buildLighthouse(stage);
  buildDock(stage);
  buildShoreDetail(stage);
  const { boat } = buildBoat(stage);
  const hives = buildHives(stage);
  buildMeadow(stage);
  const bees = buildBees(stage);
  const jacks = buildJacks(stage),
    lanterns = buildLanterns(stage),
    strings = buildStringLights(stage),
    nightLights = buildNightLights(stage);
  const beam = buildBeam(stage),
    stars = buildStars(stage);
  const puffs = buildFogPuffs(stage);
  const whale = buildWhale(stage, K);
  // last, because every builder above may have added glows
  const glowSet = buildGlows(stage, glows);
  root.add(mergeStatic(stage.statics));

  const toys: Record<(typeof TOY_IDS)[number], number> = {
    scarecrow: 0,
    lighthouse: 0,
    boat: 0,
  };
  let farmName: string | null = null,
    hiveCount = 4,
    night = 0;

  /** Design §10: the scarecrow's hat spins, the foghorn flashes the lamp, the boat toots. */
  function toy(id: string) {
    const t = TOY_IDS.find((k) => k === id);
    if (t) toys[t] = 1;
    if (id === "hives") K.fx.pop(HIVES_AT.x, 1.4, HIVES_AT.z, 0xf2c14e, 8);
  }

  function sync(s: State, dt: number, t: number) {
    const name = s.meta.farmName || DEFAULT_FARM_NAME;
    if (name !== farmName) {
      farmName = name;
      standSign.paint(name);
    }
    hiveCount = clamp(s.patch.hives, 0, MAX_HIVES);
    hives.show(hiveCount);

    for (const k of TOY_IDS) toys[k] = Math.max(0, toys[k] - dt / TOY_SECONDS);
    sea.roll(t);
    boat.position.y =
      SEA_Y + Math.sin(t * 1.1) * 0.05 + Math.sin(toys.boat * PI) * 0.12;
    boat.rotation.z =
      Math.sin(t * 0.9) * 0.06 + Math.sin(t * 13) * 0.12 * toys.boat;
    scarecrowHat.rotation.y =
      toys.scarecrow > 0 ? Math.sqrt(1 - toys.scarecrow) * PI * 4 : 0;
    beam.sweep(t);
    whale.sync(s, dt);
    bees.update(t, dt, {
      fog: K.sky.fog,
      night,
      hives: hiveCount,
      bloom: K.bloom,
    });
    puffs.drift(t, dt, K.sky.fog, K.cam.view === "stroll");
  }

  /** Night glow and sky colour, called by sky.js every frame (glow: 0 day .. 1 night). */
  function setLight(cur: {
    glow: number;
    water: THREE.Color;
    bg: THREE.Color;
  }) {
    const g = (night = cur.glow);
    sea.material.color.copy(cur.water);
    for (const m of [
      jacks,
      lanterns,
      strings,
      nightLights,
      barn,
      scale,
      beam,
      stars,
      glowSet,
    ])
      m.setNight(g);
    lighthouse.setNight(g, toys.lighthouse);
    puffs.setColor(cur.bg);
  }

  return {
    root,
    sync,
    setLight,
    paintRow,
    toy,
    readout: scale.readout,
    standSign,
    heroes,
    scarecrowHat,
    props: { wagon },
    heightAt,
    blocked,
    pathDist,
    mazeWallAt,
    sailCorners,
  };
}
