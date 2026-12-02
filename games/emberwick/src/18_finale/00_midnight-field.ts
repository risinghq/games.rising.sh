// ============================================================================
//  MIDNIGHT — the Long Field, the Wood's coming, the choice, and the morning
// ============================================================================
const FINALE: { ring: StoryEnemy[]; battle: StoryBattle | null; resolve: (() => void) | null } = {
  ring: [],
  battle: null,
  resolve: null,
};
const DARK: { k: number; to: number } = { k: 0, to: 0 };

async function askField(): Promise<void> {
  STORY.lastFieldAsk = SU.uTime.value;
  let go = false;
  await cutscene(
    "fieldAsk",
    async () => {
      await say(
        "nar",
        `Thom is waiting beside the unlit bonfire, with the whole village around him and lanterns in their hands. Once you join him there, the night will end, one way or another.`,
      );
      if (G.sparks.length < 7)
        await say(
          EL(),
          `You carry ${G.sparks.length} sparks. Whatever we choose, more would help. But the choice is yours.`,
        );
      const i: number = await choose(["Walk out among them.", "Not yet."]);
      go = i === 0;
    },
    { noBars: true },
  );
  if (go) sceneField();
  else {
    const B: StoryFire = SITES.bonfire,
      dx = player.x - B.x,
      dz = player.z - B.z,
      d = Math.hypot(dx, dz) || 1;
    INPUT.target = new V3(B.x + (dx / d) * 5.6, player.y, B.z + (dz / d) * 5.6);
  } // a few steps back into the crowd
}
function spawnRing(n = 24): void {
  const F = FIELD();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd(-0.1, 0.1),
      r = rnd(15, 18.5),
      x = F.x + Math.cos(a) * r,
      z = F.z + Math.sin(a) * r;
    const e: StoryEnemy = spawnEnemy(i % 6 === 0 ? "shade" : "gloamling", x, z, { zone: "ring" });
    e.ring = { cx: F.x, cz: F.z, r, a, sp: rnd(0.03, 0.06) * (i % 2 ? 1 : -1) };
    e.fade = 0;
    FINALE.ring.push(e);
  }
}
async function sceneField(): Promise<void> {
  if (q("main") !== 14) return;
  const F = FIELD(),
    th = N("thom")!,
    o = N("orrin")!,
    rk = N("rook")!,
    tr = N("troll");
  saveFieldCheckpoint();
  if (rk) putAt(rk, F.bx + 0.4, F.bz + 2.2, -PI * 0.75, { act: "spear" }); // in from the watch, whatever became of it
  G.track = "main"; // midnight is the only errand left
  qSet("main", 15, { quiet: true });
  CLOCK.frozen = true;
  TIME.h = 23.62;
  G.flags.noTravel = true;
  for (const e of COMBAT.enemies) if (e.alive) killEnemy(e, true);
  COMBAT.calm = true;
  if (G.flags.trollAwake && tr) trollToField(tr);
  await cutscene("field", async () => {
    AUDIO.forcedMood = "hush";
    await walkTo(player, F.bx + 1.3, F.bz + 2.4, { speed: 2.4 });
    face(player, th);
    face(th, player);
    camFocus(F.bx - 1, terrainH(F.bx, F.bz) + 1.4, F.bz + 1.5, 17);
    await say(th, `There you are.`);
    face(th, o);
    await say(th, `Orrin! You daft old— you're alive. You're ALIVE. And you have NO HAT ON.`);
    await say(
      o,
      `I've been in a pudding, Thom. Eleven Kindlings. Look at your hands. They're blue.`,
    );
    await say(th, `And look at theirs.`);
    await say(
      "nar",
      `He nods at the villagers behind him: Marta, Hilda, the twins, Sister Agnes. Their hands are pink with cold, and warm underneath.`,
    );
    await say(th, `Every winter. Every one of them. That's what the stone is for.`);
    face(th, player);
    await say(
      th,
      `You have it. I can see it in your lantern; I'd know that light anywhere. Give it to me, friend. It's nearly time.`,
    );
    await say(EL(), `Thom. It isn't yours to hold. It never was.`);
    await say(rk, `Careful, elf.`);
    if (G.flags.trollAwake && tr) {
      camFocus(tr.hx!, tr.y + 2.5, tr.hz!, 16);
      await wait(0.6);
      await say(tr, `ELF IS RIGHT.`);
      await say(rk, `…Is that the troll?`);
      await say(tr, `Hello.`);
    }
    // the Wood comes for its heart
    spawnRing();
    const H = STORY.hart!,
      hx = F.x - 9.5,
      hz = F.z - 3.5,
      base = terrainH(hx, hz);
    H.y = base - 9;
    H.g.position.set(hx, H.y, hz);
    H.g.rotation.y = Math.atan2(F.bx - hx, F.bz - hz);
    H.g.visible = true;
    H.heal = 0;
    H.fade = 1;
    H.bow = 0;
    H.mat.uniforms.uFade.value = 1;
    AUDIO.roar?.();
    CAM.shake = 1.5;
    AUDIO.forcedMood = "gloam";
    camFocus(hx, base + 5, hz, 26);
    for (let i = 0; i <= 60; i++) {
      const k = i / 60;
      H.y = lerp(base - 9, base, 1 - (1 - k) ** 3);
      await wait(1 / 30);
    }
    await say(
      "nar",
      `All round the Long Field the dark stands up. Gloam, hundreds of them, in a ring along the walls. And where the ring is thickest something gathers itself out of them: tall as a barn, antlered like a dead tree.`,
    );
    await say(N("agnes")!, `Bless us…`);
    await say(o, `There. That's the Wood. All of it that's left. It's come for its heart.`);
    camFocus(F.bx - 1, terrainH(F.bx, F.bz) + 1.4, F.bz + 1.5, 17);
    await say(th, `If the fires die tonight, we'll freeze by spring.`);
    await say(BR(), `Not if we make our own.`);
    await say(
      "nar",
      `Brakka holds up a flint and a steel, the way another man might hold up a key.`,
    );
    // swing round so the Wood stands on one side of the screen and the bonfire on the other
    {
      const B: StoryFire = SITES.bonfire,
        ux = B.x - hx,
        uz = B.z - hz,
        l = Math.hypot(ux, uz) || 1;
      CAM.yawT = Math.atan2(-uz / l, ux / l);
      camFocus((hx + B.x) / 2, base + 3, (hz + B.z) / 2, 25);
    }
    const n: number = G.sparks.length;
    await say(
      BR(),
      `Dwarves don't borrow fire. We strike it. And this one's carrying ${n === 0 ? "not one spark" : n === 1 ? "one spark" : n + " sparks"} of your hearths, freely given. ${n >= 7 ? "That’s a fire, that is." : n >= 4 ? "Might be enough. Might not." : "It’s not much to catch on, I’ll be honest."}`,
    );
    await say(N("hilda")!, `A new fire? Not from the stone?`);
    await say(o, `Not from any stone. From us.`);
    TIME.h = 23.8;
    const i: number = await choose([
      {
        t: "Give the heart to Thom.",
        sub: "the old way: he holds it through midnight, as he has eleven times",
      },
      { t: "I’ll hold it myself.", sub: "you are a wick; the fire loves you" },
      {
        t: "Give the heart back to the Wood.",
        sub: n
          ? `and let Brakka strike a new fire from the ${n === 1 ? "one spark" : n + " sparks"} you carry`
          : "and strike a new fire from nothing at all",
      },
    ]);
    STORY.choice = (["old", "wick", "wood"] as const)[i];
  });
  if (STORY.choice === "wood") finaleWood();
  else finaleHold(STORY.choice === "old" ? "old" : "wick");
}
