import { PI, V3, lerp, rnd } from "../core/shared.js";
import { scene } from "../world/scene.js";
import { SITES } from "../regions/region-types-paths.js";
import { player } from "../chars/population/placement.js";
import { PS, _pc, burst } from "../systems/particles.js";
import { CAM } from "../systems/camera.js";
import { UI } from "../ui/compose.js";
import { G, qSet } from "../state.js";
import { wait } from "../dialog/waits.js";
import { say } from "../dialog/dialogue.js";
import { cutscene } from "../dialog/cutscene.js";
import { walkTo } from "../dialog/movers.js";
import { camFocus, camFrame } from "../dialog/camera.js";
import { MAGIC } from "../magic/magic-types-config.js";
import { setFireLit } from "../magic/fire/index.js";
import { _lp } from "../magic/lantern.js";
import { COMBAT } from "../combat/enemy-core/state-stats.js";
import { killEnemy } from "../combat/enemy-core/enemy-lifecycle.js";
import { AUDIO } from "../audio/audio.js";
import type { StoryFire } from "../story/types-and-helpers.js";
import { BR, EL, N } from "../story/types-and-helpers.js";
import { STORY, face } from "../world/shared-types-helpers.js";
import { FIELD } from "../world/npc-state.js";
import { heartMesh } from "../scenes/shared.js";
import { DARK } from "./midnight-field/state.js";
import { fireYaw, midnightOut, relightAll } from "./holding-the-heart.js";
import { endGame } from "./endings.js";
import { dissolveHart } from "./hart-dissolve.js";

// ---- giving the heart back ---------------------------------------------------------------------------------------------
export async function finaleWood(): Promise<void> {
  const F = FIELD(),
    th = N("thom")!,
    o = N("orrin")!,
    H = STORY.hart!;
  qSet("main", 16, { quiet: true });
  await cutscene("wood", async () => {
    face(th, player);
    await say(th, `…No. No, please, friend—`);
    await say(
      o,
      `Thom. Let it go. Let them go. Let yourself go home warm, for once.`,
    );
    await walkTo(player, F.x - 2.4, F.z - 1.4, { speed: 1.3 });
    face(player, H.g.position);
    camFocus(
      (player.x + H.g.position.x) / 2,
      H.y + 3,
      (player.z + H.g.position.z) / 2,
      17,
    );
    for (let i = 0; i <= 40; i++) {
      H.bow = i / 40;
      await wait(1 / 30);
    }
    await say(
      "nar",
      `The great shape bends its head down to you, so close you could touch the dark of it. It is not angry. It is only cold, and it has been cold for a very long time.`,
    );
    // the heart goes home
    G.items.heart = false;
    MAGIC.tint = null;
    MAGIC.core!.getWorldPosition(_lp);
    const hm = heartMesh(1.4);
    hm.position.copy(_lp);
    scene.add(hm);
    const tgt = new V3();
    H.head.getWorldPosition(tgt);
    tgt.y -= 1.6;
    for (let i = 0; i <= 60; i++) {
      const k = i / 60;
      hm.position.lerpVectors(_lp, tgt, k * k * (3 - 2 * k));
      hm.position.y += Math.sin(k * PI) * 0.8;
      await wait(1 / 30);
    }
    scene.remove(hm);
    AUDIO.mend?.();
    AUDIO.bossDie?.();
    for (let i = 0; i < 90; i++) {
      H.heal = i / 90;
      await wait(1 / 30);
    }
    for (const e of COMBAT.enemies)
      if (e.alive) {
        e.mat.uniforms.uRim!.value.set(0x7affa0);
        e.mat.uniforms.uCore!.value.set(0x0a1a08);
      }
    await say(EL(), `…Oh. Oh, there you are.`);
    await say(
      "nar",
      `The dark of it goes green, and then gold, and then it is not dark at all: a stag made of the light that comes through leaves. All round the field, the gloam go green with it.`,
    );
    G.flags.woodHealed = true;
    dissolveHart(true);
    for (const e of COMBAT.enemies)
      if (e.alive) {
        e.ring = null;
        e.homeward = true;
      }
    await wait(3.2);
    for (const e of COMBAT.enemies) if (e.alive) killEnemy(e, true);
    await midnightOut();
    const bf: StoryFire = SITES.bonfire,
      br = BR();
    camFrame([player, th, bf, br, N("mira")!], {
      yaw: fireYaw(),
      min: 12,
      max: 24,
    }); // over to the bonfire, where it happens now
    await say(th, `…So.`);
    await say(
      BR(),
      `Right. Everyone who gave this wick a spark: hold up your hands. Doesn't matter if nobody can see you.`,
    );
    await walkTo(br, bf.x + 1.2, bf.z + 0.6, { speed: 2 });
    face(br, bf);
    camFrame([player, bf, br], { min: 11, max: 20 }); // in close: the lantern, the dwarf and the tinder
    await say(
      "nar",
      `Brakka kneels by the bonfire. Steel scrapes on flint, and a thread of sparks falls into the tinder.`,
    );
    for (let i = 0; i < 3; i++) {
      PS.a.spawn(
        bf.x + 0.5,
        bf.y - 0.2,
        bf.z + 0.3,
        rnd(-1, 1),
        rnd(0.5, 2),
        rnd(-1, 1),
        0.4,
        0.08,
        0.02,
        _pc.set(0xfff0c0),
        1.6,
        0,
        { shape: 2, grav: 6 },
      );
      AUDIO.thud?.();
      await wait(0.35);
    }
    // the sparks pour out of the lantern into the tinder, one from each hearth
    MAGIC.core!.getWorldPosition(_lp);
    for (const _spark of G.sparks) {
      for (let k = 0; k < 14; k++) {
        const u = k / 14;
        PS.a.spawn(
          lerp(_lp.x, bf.x, u),
          lerp(_lp.y, bf.y, u) + Math.sin(u * PI) * 1.2,
          lerp(_lp.z, bf.z, u),
          0,
          0.2,
          0,
          0.8,
          0.14,
          0.03,
          _pc.set(0xffc060),
          1.6,
          0,
          { shape: 2 },
        );
      }
      AUDIO.chime?.(1);
      await wait(0.35);
    }
    if (G.sparks.length >= 7) {
      bf.color = 0xfff0c0;
      if (bf.e) bf.e.color.set(0xfff0d0);
      setFireLit(bf, true);
      burst(bf.x, bf.y + 1, bf.z, 120);
      CAM.shake = 0.8;
      DARK.to = 0;
      UI.fade(0, 2.5);
      camFrame([bf, br, th, N("mira")!, o, player], {
        min: 13,
        max: 26,
        rate: 1.4,
      }); // and back, slowly, to take in everyone it warms
      await wait(1.8);
      relightAll();
      await say(N("mira")!, `It caught. It CAUGHT!`);
      await say(th, `…That's not the Hearthstone's fire.`);
      await say(
        o,
        `No. It's ours. It's everybody's. Light your lanterns, Thom.`,
      );
      th.act = null;
      await say(th, `My hands are warm.`);
      endGame("newfire");
    } else {
      bf.small = true;
      setFireLit(bf, true);
      if (bf.e) {
        bf.e.int = 5;
        bf.e.range = 7;
      }
      DARK.to = 0.55;
      UI.fade(0.3, 2);
      camFrame([bf, br, N("hilda")!, th], { min: 10, max: 18, rate: 1.4 }); // a small fire wants a close shot
      await wait(1.4);
      await say(N("hilda")!, `…It's tiny.`);
      await say(
        BR(),
        `It's alive. That's the part that matters. Cup your hands round it, all of you. Nobody breathe on it.`,
      );
      await say(th, `Then we'll carry it home together. A little at a time.`);
      endGame("smallfire");
    }
  });
}
