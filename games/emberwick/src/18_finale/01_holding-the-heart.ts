// ---- holding the heart through midnight: the Wood's last, worst grab ---------------------------------------------
async function finaleHold(kind: "old" | "wick"): Promise<void> {
  const F = FIELD(),
    th = N("thom")!,
    o = N("orrin")!;
  qSet("main", 16, { quiet: true });
  await cutscene("hold", async () => {
    if (kind === "old") {
      await say(th, `Thank you.`);
      G.items.heart = false;
      MAGIC.tint = null;
      const h = heartMesh(1.3);
      h.position.set(0, -0.66, 0.15);
      th.rig!.armR.add(h);
      STORY.thomHeart = h;
      th.act = "point";
      await walkTo(th, F.bx - 1.4, F.bz - 0.4, { speed: 1.2 });
      face(th, STORY.hart!.g.position);
      await say(th, `Stand close, everyone. It's going to be cold.`);
    } else {
      await say(th, `You? You'd do that? For us?`);
      await say(EL(), `…If you must.`);
      await say(BR(), `Then I'm standing right here.`);
    }
    await say(o, `Here it comes!`);
    AUDIO.roar?.();
    CAM.shake = 1;
  });
  COMBAT.calm = false;
  AUDIO.forcedMood = "combat";
  COMBAT.faintHook = () => {
    teleportParty(F.bx + 2.6, F.bz + 2.2, -PI / 2);
    fixPartyY();
  };
  UI.toast(
    "Midnight",
    "Hold on until the year turns. Keep the gloam off the Long Field.",
    "combat",
    5,
  );
  await new Promise<void>((res) => {
    FINALE.battle = { t: 0, dur: 46, next: 1.5, slam: 4, res };
  });
  COMBAT.faintHook = null;
  AUDIO.forcedMood = "hush";
  await cutscene("midnight", async () => {
    COMBAT.calm = true;
    const bf0: StoryFire = SITES.bonfire;
    camFrame(kind === "old" ? [th, bf0, player] : [player, bf0, BR(), EL()], {
      yaw: fireYaw(),
      min: 12,
      max: 30,
    }); // wherever the fight left us, look to the bonfire
    await midnightOut();
    await say(
      "nar",
      kind === "old"
        ? `In the dark, Thom lifts the heart over his head, the way he has eleven times before.`
        : `In the dark, the heart in your lantern goes cold — and then, slowly, it remembers you, and grows warm again.`,
    );
    await wait(0.8);
    const bf: StoryFire = SITES.bonfire;
    setFireLit(bf, true);
    burst(bf.x, bf.y + 1, bf.z, 80);
    CAM.shake = 0.6;
    DARK.to = 0;
    UI.fade(0, 2.2);
    camFrame(kind === "old" ? [bf, th, o, N("marta")!] : [bf, player, BR(), EL(), N("marta")!], {
      min: 12,
      max: 28,
      rate: 1.4,
    });
    for (const e of COMBAT.enemies)
      if (e.alive) {
        e.ring = null;
        killEnemy(e);
      }
    dissolveHart(false);
    await wait(2.2);
    relightAll();
    await say(N("marta")!, `It's lit. Oh, it's lit…`);
    if (kind === "old") {
      th.pose = "kneel";
      await say(th, `…There. That's twelve.`);
      await say(o, `Thom? Thom. Somebody, blankets. ALL the blankets.`);
    } else {
      await say(BR(), `You alright? You're… you're glowing a bit.`);
      await say(
        EL(),
        `It has taken hold of you. You will not be cold again. And you will not leave.`,
      );
    }
  });
  endGame(kind === "old" ? "old" : "wick");
}
function finaleUpdate(dt: number): void {
  const B2 = FINALE.battle;
  if (!B2) return;
  B2.t += dt;
  TIME.h = lerp(23.8, 23.995, clamp(B2.t / B2.dur, 0, 1));
  B2.next -= dt;
  B2.slam -= dt;
  if (B2.next <= 0) {
    B2.next = B2.t > 30 ? 3.2 : 4.6;
    const free = FINALE.ring
      .filter((e) => e.alive && e.ring)
      .sort(
        (a, b) =>
          Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z),
      );
    for (const e of free.slice(0, B2.t > 24 ? 3 : 2)) e.ring = null;
    if (free.length < 6) {
      const F = FIELD();
      for (let i = 0; i < 3; i++) {
        const a = rnd(0, TAU),
          e: StoryEnemy = spawnEnemy("gloamling", F.x + Math.cos(a) * 17, F.z + Math.sin(a) * 17, {
            zone: "ring",
          });
        e.fade = 0;
      }
    }
  }
  if (B2.slam <= 0 && !COMBAT.down) {
    B2.slam = B2.t > 30 ? 3.6 : 5.2;
    shadowSlam(player.x + rnd(-0.5, 0.5), player.z + rnd(-0.5, 0.5), 2.2, 1.25, 2);
    AUDIO.roar?.();
  }
  if (B2.t >= B2.dur && !COMBAT.down && !SCENE.active) {
    FINALE.battle = null;
    B2.res();
  }
}
async function midnightOut(): Promise<void> {
  TIME.h = 23.998;
  AUDIO.forcedMood = "hush";
  AUDIO.bell?.(12);
  await wait(0.8);
  for (const f of KFIRES)
    if (f.lit && !["ghost", "wisp", "gloam"].includes(f.kind)) {
      f.wasLit = true;
      setFireLit(f, false, true);
    }
  DARK.to = 1;
  UI.fade(0.62, 1.4);
  await say(
    "nar",
    `Midnight. Every flame on the Long Field goes out at once, as if something had breathed in. Then every window in Emberwick, far off up the road. Then the stars seem the only lights left in the world.`,
  );
  await wait(0.6);
}
function relightAll(): void {
  for (const f of KFIRES) if (f.wasLit && !f.lit) setFireLit(f, true, true);
  DARK.to = 0;
}
function dissolveHart(healed: boolean): void {
  const H = STORY.hart;
  if (!H || !H.g.visible) return;
  H.dissolve = { t: 0, healed };
}
function updateHartDissolve(dt: number): void {
  const H = STORY.hart;
  if (!H || !H.dissolve) return;
  const d = H.dissolve;
  d.t += dt;
  const k = clamp(d.t / 3, 0, 1);
  H.fade = 1 - k;
  H.heal = d.healed ? Math.max(H.heal, 1) : H.heal;
  H.mat.uniforms.uFade.value = 1 - k;
  const p = H.g.position;
  for (let i = 0; i < 6; i++) {
    const c: number = d.healed ? pick([0x7affa0, 0xd8ffb0, 0xffe08a]) : pick([0x140c1c, 0x24183a]);
    const sp = d.healed ? PS.a : PS.n;
    sp.spawn(
      p.x + rnd(-2, 2),
      p.y + rnd(1, 7),
      p.z + rnd(-2.5, 2.5),
      rnd(0.5, 2.5),
      rnd(0.5, 2),
      rnd(-3, -0.8),
      rnd(2, 4),
      d.healed ? 0.18 : 0.4,
      0.05,
      _pc.set(c),
      d.healed ? 1.2 : 0.7,
      0,
      { shape: d.healed ? 2 : 0, drag: 0.3 },
    );
  }
  if (k >= 1) {
    H.g.visible = false;
    H.dissolve = null;
  }
}

// the bonfire, shot from beyond it so the village gathered behind it is facing the camera
const fireYaw = (): number => {
  const F = FIELD(),
    bf: StoryFire = SITES.bonfire;
  return Math.atan2(bf.x - (F.x + 2.6), bf.z - (F.z + 6));
};
