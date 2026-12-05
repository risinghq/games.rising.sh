// The giant corner: Grandpa's tin, the seedling and the hoop house, the vine, three little fruits before the cull,
// then HER, the sign with her name, the care props, the shade sail and the second plot.
// Each component owns its own animation state; this file builds them in a fixed order and hands each one the frame.
//
// Phase 'newgame' (title, new farm) and a missing state show Grandpa's legendary BIG EARL. A null giant hides the corner.
// Reads s.giant and s.events.active, never the hidden weight.
// fx: giant/measure, giant/creak, giant/split, giant/grow, giant/start, giant/cull, giant/tin, giant/transplant, giant/rooted.
import * as THREE from "three";
import { lerp, damp, rng, pumpkinGeo, disposeTree } from "../kit.js";
import { PLACES } from "../../sim/layout.js";
import type { State } from "../../sim/types.js";
import type { Kit, FxEvent } from "../types.js";
import { GIANT_X, GIANT_Z, PRIMARY_PLOT, SECONDARY_PLOT } from "./constants.js";
import { createFruit, createFruitTrio } from "./fruit.js";
import { createVine } from "./vine.js";
import { createSeedling } from "./seedling.js";
import { createTin } from "./tin.js";
import { createCareProps, createKelpPile } from "./props.js";
import { createShadeSail } from "./shade.js";
import { createSign } from "./sign.js";
import { createMeasuringTape } from "./tape.js";
import { createDawnBees } from "./bees.js";
import { hasFruit, isGone, showsCulledFruit } from "./stage.js";
import type { GiantContext, GiantFrame, GiantVisualState } from "./types.js";

const RANDOM_SEED = 6100;
const FALLBACK_DAY = 150;
const BIG_GROW_POUNDS = 4;
const CREAK_SHUDDER_SECONDS = 1;
const SPLIT_SHUDDER_SECONDS = 1.4;

const LEGEND = {
  stage: "fruit",
  name: "Big Earl",
  est: 1450,
  wc: 1450,
  shade: true,
  color: "O",
  shape: "round",
  setDay: -60,
  m: 0.6,
} satisfies GiantVisualState;

export default function createGiantView(kit: Kit) {
  const random = rng(RANDOM_SEED);
  const root = new THREE.Group();
  root.name = "giant";
  kit.scene.add(root);
  const heightAt = (x: number, z: number) => kit.world?.heightAt?.(x, z) ?? 0;
  const context: GiantContext = {
    root,
    kit,
    groundY: heightAt(GIANT_X, GIANT_Z),
    heightAt,
    random,
  };

  // The seeded random stream is drawn in this order. Reordering changes every decal and leaf.
  const shellGeometry = pumpkinGeo({
    ribs: 10,
    ws: 50,
    hs: 22,
    squash: 0.66,
    groove: 0.07,
  });
  const primary = createFruit(context, shellGeometry, GIANT_X, GIANT_Z);
  const secondary = createFruit(
    context,
    shellGeometry,
    SECONDARY_PLOT.x,
    SECONDARY_PLOT.z,
  );
  const trio = createFruitTrio(context, shellGeometry);
  const vine = createVine(context, trio);
  const seedling = createSeedling(context);
  const tin = createTin(context);
  const props = createCareProps(context);
  const shade = createShadeSail(context);
  const sign = createSign(context);
  const tape = createMeasuringTape(primary.body, shellGeometry.userData.top);
  const kelp = createKelpPile(context, PLACES.kelp);
  const bees = createDawnBees(context, vine.blossomPosition);

  kit.squashables && (kit.squashables.giant = primary.wobble);

  function sync(state: State | null, deltaTime: number, elapsedTime: number) {
    const legend =
      state == null || state.giant == null || state.clock.phase === "newgame";
    const plant: GiantVisualState | null = legend ? LEGEND : state.giant;
    if (!plant) {
      root.visible = false;
      return;
    }
    root.visible = true;
    const stage = String(plant.stage || "none");
    const frame: GiantFrame = {
      plant,
      legend,
      stage,
      day: state?.clock?.day ?? FALLBACK_DAY,
      clock: state?.clock,
      state,
      fruiting: hasFruit(plant),
      deltaTime,
      elapsedTime,
    };

    const secondPlant = legend ? null : (plant.plot2 ?? null);
    const showsSecond =
      !!secondPlant && showsCulledFruit(secondPlant) && !isGone(stage);
    primary.sync(plant, showsCulledFruit(plant), frame);
    secondary.sync(secondPlant ?? {}, showsSecond, frame);
    const place = showsSecond ? PRIMARY_PLOT : { x: GIANT_X, z: GIANT_Z };
    primary.pivot.position.x = lerp(
      primary.pivot.position.x,
      place.x,
      damp(deltaTime, 3),
    );
    primary.pivot.position.z = lerp(
      primary.pivot.position.z,
      place.z,
      damp(deltaTime, 3),
    );

    tin.sync(stage, deltaTime);
    seedling.sync(frame);
    vine.sync(frame);
    props.sync(frame);
    shade.sync(plant.shade, deltaTime);
    tape.sync(deltaTime);
    sign.sync(frame);
    kelp.sync(frame);
    bees.sync(frame);
  }

  function fx(event: FxEvent) {
    switch (event.type) {
      case "giant/measure":
        tape.start();
        break;
      case "giant/creak":
        (event.plot === 2 ? secondary : primary).shudder(CREAK_SHUDDER_SECONDS);
        break;
      case "giant/split":
        (event.plot === 2 ? secondary : primary).shudder(SPLIT_SHUDDER_SECONDS);
        break;
      case "giant/grow":
        if (event.gain >= BIG_GROW_POUNDS)
          (event.plot === 2 ? secondary : primary).swell();
        break;
      case "giant/start":
        tin.pop();
        break;
      case "giant/cull":
        if (event.plot !== 2) sign.startPainting();
        break;
      case "giant/tin":
        tin.tap(event.step);
        break;
      case "giant/transplant":
        if (event.plot === 1) seedling.riseHoop();
        break;
      case "giant/rooted":
        if (event.plot === 1) seedling.perkUp();
        break;
    }
  }

  return {
    sync,
    fx,
    root,
    fruit: primary.body,
    fruitPos: primary.pivot,
    sign: sign.texture,
    dispose() {
      kit.scene.remove(root);
      disposeTree(root);
      if (kit.squashables?.giant === primary.wobble)
        delete kit.squashables.giant;
    },
  };
}
