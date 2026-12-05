// The October view [slice: season] (design §7, §12 performance): everything that comes with the crowds.
// - families.ts: the crowd of families on foot, their kids, and what they have picked
// - cars.ts: cars where the sim drives them, the line on Route 46 and the U-turns out of it
// - wagons.ts: the corral, strays in the rows, your restock wagon
// - goat.ts: Pamela and the runaway pumpkin
// - cameos.ts: the lost joey, the proposal, Gran directing traffic, Dez and Howie
// - hits.ts: tap targets; fx.ts: juice on RING UP, restocks and the weekend's moments
// pools.ts owns the instanced meshes they all put into.
// Budget: about 10 draw calls on top of the crowd's visible meshes; nothing here casts a shadow but the hero rigs.
import * as THREE from "three";
import { gameDt, tickKey, PG, PG_LO, lodFar } from "../kit.js";
import { T } from "../../sim/tuning.js";
import type { State } from "../../sim/types.js";
import type { Kit } from "../types.js";
import { createCameos } from "./cameos.js";
import { createCars } from "./cars.js";
import { TPS } from "./constants.js";
import { createFamilies } from "./families.js";
import { createSeasonFx } from "./fx.js";
import { createGoat } from "./goat.js";
import { createHits } from "./hits.js";
import { createPools } from "./pools.js";
import { drawWagons } from "./wagons.js";

export default function createSeasonView(K: Kit) {
  const { scene, folk, phone, world } = K;
  const S = T.season,
    cap = phone ? S.visibleCap.phone : S.visibleCap.desktop;
  const root = new THREE.Group();
  root.name = "season";
  scene.add(root);
  const crowd = folk.createCrowd(K, { adults: cap + 4, kids: cap * 2 + 2 });
  const pools = createPools(root, world);
  const families = createFamilies(K, crowd, pools, cap);
  const cars = createCars(pools);
  const goat = createGoat(K);
  const cameos = createCameos(K, crowd);
  const hits = createHits(K, families.disp, goat);
  const juice = createSeasonFx(K, goat, cars.noteUturn);
  const clk: { t?: number } = {};
  const lod = { far: false };

  // The weekend is not on: nothing walks, drives or waits. Only the wagons show in October.
  function rest(s: State | null, oct: boolean) {
    families.clear();
    crowd.end();
    goat.hide();
    cameos.hide();
    hits.clear();
    if (oct && s?.season) drawWagons(K, pools, s);
    pools.finish();
  }

  function sync(s: State | null, dt: number) {
    pools.setPumpGeometry(lodFar(lod, K.cam.pxPerUnit) ? PG_LO : PG); // pumpkins in arms and wagons (render/patch)
    pools.begin();
    crowd.begin();
    const se = s?.season,
      oct = s?.clock?.phase === "october";
    if (world.props.wagon) world.props.wagon.visible = !oct;
    const weekend = !!(
      s &&
      oct &&
      s.clock.sub !== "weekday" &&
      s.clock.minute >= T.calendar.weekend.open
    );
    if (!weekend || !se || !s) return rest(s, oct);
    const gdt = gameDt(clk, s, dt, TPS),
      key = tickKey(s),
      acc = s.clock.acc || 0;
    families.draw(s, dt, gdt, key, acc);
    cars.draw(s, key, acc, gdt);
    drawWagons(K, pools, s);
    goat.draw(se, dt, gdt, key, acc);
    cameos.draw(s, dt);
    juice.update(dt);
    crowd.end();
    pools.finish();
    hits.sync(s);
  }

  // read-only handles for tools/speeds.mjs (what is drawn where, frame by frame)
  K.seasonView = {
    disp: families.disp,
    shown: families.shown,
    goat: goat.G,
    runaway: goat.runaway.position,
  };

  return {
    sync,
    fx: juice.handle,
    dispose() {
      crowd.dispose();
      scene.remove(root);
      pools.dispose();
      goat.dispose();
      cameos.dispose();
      hits.clear();
    },
  };
}
