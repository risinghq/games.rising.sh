// [Track A] The visitors' view (plan §3.2, §3.3; rulings R4): Biscuit and Grandpa's old biscuit tin, the harbor seal (Biscuit
// guarding her), the otter and her pup in the cove (and floating in with every kelp bundle), the possum mom who keels over
// with her joeys beside her, the skunk family under the sail with their tails up like parasols, Pamela the goat, the bees on
// the scarecrow's hat, and Gran's washing line. Reads s.mischief (src/sim/mischief.js) and never mutates it.
//
// The sim says who is here and where; the walking in and out is render-only timing (a visitor strolls in from its
// MISCHIEF_ENTRY point in a few real seconds, does its pose, and strolls out when the sim lets it go). At most three
// visitors are on screen (a visitor, Pamela, and the otter's kelp run), each built the first time it is needed and kept.
// fx: mischief/look (a ✦ tap: the visitor's one animation, after the camera's glide), mischief/startle (a green puff, they
// bolt), mischief/whistle (Biscuit runs to Pamela and walks her home), mischief/leave, event 'kelp' (the otter delivers).
// Tap: each visitor is a hitbox (kind 'visitor'): tapping the seal is the same as tapping her ✦ (ui/mischief.js).
import * as THREE from "three";
import { SWARM_SPOTS } from "../../sim/layout.js";
import type { State } from "../../sim/types.js";
import type { Kit } from "../types.js";
import { createStage } from "./stage.js";
import { createBiscuit } from "./biscuit.js";
import { createWashing } from "./washing.js";
import { createBees } from "./bees.js";
import { createDig } from "./dig.js";
import { createPossum } from "./possum.js";
import { createHerd } from "./herd.js";
import { createCourier } from "./courier.js";
import { createEvents } from "./events.js";
import { sealSync } from "./seal.js";
import { otterSync } from "./otter.js";
import { skunksSync } from "./skunks.js";
import { pamelaSync } from "./pamela.js";

export default function createMischiefView(K: Kit) {
  const root = new THREE.Group();
  root.name = "mischief";
  K.scene.add(root);
  const stage = createStage(K, root);
  const biscuit = createBiscuit(K, stage.ground);
  const washing = createWashing(root),
    bees = createBees(root);
  const dig = createDig(root, biscuit),
    possum = createPossum(stage, root);
  const herd = createHerd(stage, biscuit),
    courier = createCourier(stage);

  function sync(s: State | null, dt: number, t: number) {
    const m = s?.mischief,
      grow = s?.clock?.phase === "grow";
    stage.today = s?.clock?.day ?? 0;
    const v = grow ? m?.visit : null,
      pv = grow ? m?.pamela?.visit : null;
    // cast.js swaps the shawl for a tea towel on Gran herself
    washing.showShawl(!m?.pamela?.shawl);
    K.cast?.granTeaTowel?.(!!m?.pamela?.shawl);
    const want = new Set<string>();
    if (v) {
      if (v.id === "biscuit_dig") {
        want.add("dig");
        dig.sync(v, dt);
      }
      if (v.id === "seal_haulout") {
        want.add("seal");
        sealSync(stage, biscuit, v, dt);
      }
      if (v.id === "otter_look") {
        want.add("otter");
        otterSync(stage, biscuit, v, dt);
      }
      if (v.id === "possum_nap") {
        want.add("possum");
        possum.sync(v, dt);
      }
      if (v.id === "skunk_shade") {
        want.add("skunk");
        want.add("kit1");
        want.add("kit2");
        skunksSync(stage, v, dt);
      }
    }
    if (pv) {
      want.add("pamela");
      pamelaSync(stage, pv, dt);
    } else if (herd.keepsPamela) want.add("pamela");
    if (!want.has("dig")) dig.hide();
    if (!want.has("seal")) biscuit.free("seal");
    if (!want.has("otter")) biscuit.free("otter");
    for (const [key, a] of stage.actors)
      if (!want.has(key) && a.state !== "out") stage.leave(key);
    herd.sync(dt);
    courier.sync(dt);
    stage.walkOut(dt, t);
    bees.sync(
      grow && m?.look?.id === "swarm" ? SWARM_SPOTS.scarecrow : null,
      t,
    );
    stage.syncHits();
  }

  K.mischief = {
    actors: stage.actors,
    dog: biscuit.dog,
    get biscuitBy() {
      return biscuit.by;
    },
  }; // for dev tools and screenshots
  return {
    sync,
    fx: createEvents(K, stage, { dig, herd, courier }),
    dispose() {
      stage.dispose();
      K.scene.remove(root);
      bees.dispose();
    },
  };
}
