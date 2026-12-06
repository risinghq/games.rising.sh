// ---- act one: the report to Thom, the gathering in the square, and Hilda's forge ---------------
import { PI, lerp } from "../../core/shared.js";
import { CHARS } from "../../chars/models/parts.js";
import { PARTY, player } from "../../chars/population/placement.js";
import { PS, _pc, burst } from "../../systems/particles.js";
import { TIME } from "../../systems/lighting/time-keys.js";
import { CAM } from "../../systems/camera.js";
import { G, giveSpark, q, qSet } from "../../state.js";
import { wait } from "../../dialog/waits.js";
import { choose, say } from "../../dialog/dialogue.js";
import { cutscene } from "../../dialog/cutscene.js";
import { camFocus } from "../../dialog/camera.js";
import { fadeIn, fadeOut } from "../../dialog/fades.js";
import { MAGIC } from "../../magic/magic-types-config.js";
import { fireById } from "../../magic/fire/index.js";
import { _lp } from "../../magic/lantern.js";
import { AUDIO } from "../../audio/audio.js";
import type { StoryFire, StoryID } from "../../story/types-and-helpers.js";
import { BR, EL, N } from "../../story/types-and-helpers.js";
import { face, goHome, putAt } from "../../world/shared-types-helpers.js";
import { partyNear } from "../shared.js";

const REPORT_FADE_SECONDS = 0.7;
const SQUARE_GATHERING_MIN_HOUR = 18.7;
const SQUARE_PARTY_SPOT = { x: 2.6, z: -5.2, facing: -PI * 0.7 };
const SQUARE_CAMERA = { x: 0, y: 1.6, z: -6.6, distance: 21 };
const THOM_SQUARE_SPOT = { x: 0, z: -3.5, facing: PI };

export async function sceneReport(): Promise<void> {
  const thom = N("thom")!;
  const rook = N("rook")!;
  await cutscene("report", async () => {
    face(thom, player);
    await say(
      thom,
      `You've been down in the tower. Pell's face says you found something.`,
    );
    await choose([
      "Orrin took the Hearthstone himself.",
      "The candles showed us: Orrin took it.",
    ]);
    await say(thom, `Orrin? No. No, he wouldn't…`);
    await say(
      thom,
      `…He would. The old fool. He's been at me about it all year.`,
    );
    await say(EL(), `About what?`);
    await say(
      thom,
      `About whether I'm too old to carry it. Whether it's too cold a job for an old man.`,
    );
    await say(BR(), `Your hands are shaking.`);
    await say(
      thom,
      `It's autumn, Master Dwarf. Everybody's hands are shaking.`,
    );
    await fadeOut(REPORT_FADE_SECONDS);
    TIME.h = Math.max(TIME.h, SQUARE_GATHERING_MIN_HOUR);
    gatherSquare();
    partyNear(
      SQUARE_PARTY_SPOT.x,
      SQUARE_PARTY_SPOT.z,
      SQUARE_PARTY_SPOT.facing,
    );
    await wait(0.2);
    await fadeIn(0.9);
    camFocus(
      SQUARE_CAMERA.x,
      SQUARE_CAMERA.y,
      SQUARE_CAMERA.z,
      SQUARE_CAMERA.distance,
    );
    await say(thom, `Friends. Friends! Listen to me.`);
    await say(
      thom,
      `The Hearthstone has been taken out of Emberwick. Not by any troll. By Orrin, for reasons of his own, which I mean to hear from him myself.`,
    );
    await say(
      thom,
      `These three are going to find him. Until they do: keep your hearths fed. Light every lamp you own.`,
    );
    await say(
      thom,
      `At midnight we gather on the Long Field, as we always have. If the stone comes home, we will have our Kindling. If it doesn't…`,
    );
    await wait(0.9);
    await say(
      thom,
      `…then we will be cold together. And that is better than being cold alone.`,
    );
    await say(N("greta")!, `And the gloam, Elder? It's nearly dark.`);
    await say(
      rook,
      `The watch will hold the cave road. The rest of you stay inside the lamplight.`,
    );
    face(rook, player);
    await say(
      rook,
      `And you. You're going out there with a lantern and good intentions? You'll want fire with teeth. Hilda's forge, east side of the square. Tell her I sent you.`,
    );
    await fadeOut(REPORT_FADE_SECONDS);
    sendVillagersHome();
    thom.act = "shiver";
    await wait(0.2);
    await fadeIn(0.8);
  });
  qSet("main", 5);
}

// Everyone who lives in the village goes back to their own post, except the party, the
// troll and Orrin, who isn't there.
function sendVillagersHome(): void {
  for (const c of CHARS) {
    const isInParty = PARTY.some((member) => member === c);
    if (isInParty || !c.spawn || c.echo || c.id === "troll" || c.id === "orrin")
      continue;
    goHome(c);
  }
}

// Where each villager stands in the square, as [id, x, z]. Everyone faces Thom.
const SQUARE_CROWD: [StoryID, number, number][] = [
  ["marta", -5.6, -6.4],
  ["hilda", -4.4, -9.6],
  ["mira", -2.5, -10.7],
  ["agnes", 0.2, -10.9],
  ["bess", 2.0, -9.8],
  ["wil", 4.6, -9.9],
  ["greta", 5.7, -7.0],
  ["pip", -6.2, -8.6],
  ["nell", 6.8, -9.1],
  ["tobias", 0.9, -6.6],
  ["hob", -2.0, -6.0],
  ["ned", -4.0, -11.6],
  ["lyle", 3.6, -11.8],
  ["tamsin", -0.9, -12.6],
  ["pell", 1.9, -12.5],
  ["rook", 4.0, -5.6],
];

function gatherSquare(): void {
  const thom = N("thom")!;
  putAt(thom, THOM_SQUARE_SPOT.x, THOM_SQUARE_SPOT.z, THOM_SQUARE_SPOT.facing, {
    act: null,
  });
  for (const [id, x, z] of SQUARE_CROWD) {
    const villager = N(id);
    if (!villager) continue;
    const facingThom = Math.atan2(0 - x, THOM_SQUARE_SPOT.z - z);
    putAt(villager, x, z, facingThom, { act: id === "rook" ? "spear" : null });
  }
}

const LANTERN_FLAME_PARTICLES = 30;
const LANTERN_FLAME_ARC_HEIGHT = 0.6;
const LANTERN_FLAME_COLOUR = 0xffc060;
const FORGE_FLARE_PARTICLES = 40;
const FORGE_SHAKE = 0.4;

// A stream of sparks arcs from the lantern's core into the forge.
function streamLanternFlameInto(forge: StoryFire): void {
  MAGIC.core!.getWorldPosition(_lp);
  for (let i = 0; i < LANTERN_FLAME_PARTICLES; i++) {
    const u = i / LANTERN_FLAME_PARTICLES;
    PS.a.spawn(
      lerp(_lp.x, forge.x, u),
      lerp(_lp.y, forge.y, u) + Math.sin(u * PI) * LANTERN_FLAME_ARC_HEIGHT,
      lerp(_lp.z, forge.z, u),
      0,
      0.3,
      0,
      0.7,
      0.12,
      0.02,
      _pc.set(LANTERN_FLAME_COLOUR),
      1.5,
      0,
      { shape: 2 },
    );
  }
}

export async function sceneAxe(): Promise<void> {
  const hilda = N("hilda")!;
  const dwarf = BR();
  await cutscene("axe", async () => {
    face(hilda, player);
    await say(
      hilda,
      `Rook sent you. Course he did. And my forge took to your lantern like a cat to a lap. Good.`,
    );
    await say(
      hilda,
      `Now. You, dwarf. That's a fine axe. Dwarf-work. But it's cold iron, and cold iron's no use against cold things. Give it here.`,
    );
    await say(dwarf, `Nobody touches the axe.`);
    await say(hilda, `Give it here.`);
    await say(dwarf, `…Mind the edge.`);
    await say(
      hilda,
      `Into the coals… and you: give it a breath of that lantern-flame. Just a breath.`,
    );
    const forge: StoryFire = fireById("forge")!;
    streamLanternFlameInto(forge);
    AUDIO.whoosh?.("forge");
    burst(forge.x, forge.y + 0.3, forge.z, FORGE_FLARE_PARTICLES);
    CAM.shake = FORGE_SHAKE;
    await wait(1.1);
    G.flags.axeKindled = true;
    await say(
      "nar",
      `The axe comes out of the forge glowing along its edge, and it doesn't stop glowing.`,
    );
    await say(dwarf, `…I think I'm in love.`);
    await say(hilda, `With the axe, I hope.`);
    await say(
      hilda,
      `One more thing. Old custom: on Harvest Eve you give a spark of your hearth to a friend. It means: if your fire ever goes out, come to mine.`,
    );
    giveSpark("hilda", "Hilda");
    await say(
      hilda,
      `Sparks don't burn in a lantern. They just remember who gave them. Collect enough and you're never cold anywhere in this valley.`,
    );
    await say(
      hilda,
      `Pell's been telling everyone Orrin walked out the west road every evening this week. Toward the Barrow Downs. Start there.`,
    );
    await say(
      EL(),
      `Night is falling. Wayfires stand along the roads; kindle them as you find them, and you can travel between them from your map.`,
    );
  });
  qSet("main", 6);
  if (q("watch") < 0) qSet("watch", 0);
}
