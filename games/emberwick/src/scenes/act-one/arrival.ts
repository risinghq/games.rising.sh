// ---- act one: the village at dusk. Arrival, the alarm, the lantern -----------------------------
import { IS_TOUCH, PI } from "../../core/shared.js";
import { player } from "../../registry/placement.js";
import { TIME } from "../../registry/time-keys.js";
import { UI } from "../../registry/ui.js";
import { G, q, qSet } from "../../state.js";
import { wait } from "../../dialog/waits.js";
import { say } from "../../dialog/dialogue.js";
import { cutscene } from "../../dialog/cutscene.js";
import { SCENE } from "../../registry/cutscene.js";
import { walkTo } from "../../dialog/movers.js";
import { camFocus } from "../../dialog/camera.js";
import { fadeIn } from "../../dialog/fades.js";
import { giveLantern } from "../../magic/lantern.js";
import { AUDIO } from "../../audio/audio.js";
import { BR, EL, N } from "../../story/types-and-helpers.js";
import { face, goHome, putAt } from "../../world/shared-types-helpers.js";
import { partyNear } from "../shared.js";

const OPENING_HOUR = 17.3;
const OPENING_PARTY_SPOT = { x: -3.6, z: -14.4, facing: 0.1 };
const OPENING_FADE_IN_SECONDS = 1.6;
const HOW_TO_PLAY_SECONDS = 7;
const HOW_TO_PLAY_TOUCH =
  "Drag anywhere to walk, or tap where you want to go. Tap people and fires to talk and kindle, or use the F button. Spells are the round buttons.";
const HOW_TO_PLAY_KEYBOARD =
  "Walk with W A S D (or click the ground). Talk and use things with F. Turn the view with Q and E.";

export async function sceneOpening(): Promise<void> {
  await cutscene("opening", async () => {
    UI.fade(1, 0);
    TIME.h = OPENING_HOUR;
    partyNear(
      OPENING_PARTY_SPOT.x,
      OPENING_PARTY_SPOT.z,
      OPENING_PARTY_SPOT.facing,
    );
    await wait(0.5);
    await fadeIn(OPENING_FADE_IN_SECONDS);
    UI.showBanner("Emberwick", "Harvest Eve");
    await say(
      BR(),
      `That cider was everything they promised. I can't feel my teeth.`,
    );
    await say(
      EL(),
      `The Elder lights the festival lanterns at dusk. We should be in the square.`,
    );
    await say(BR(), `You said that about the cider.`);
    await say(EL(), `And was I wrong?`);
  });
  qSet("main", 0);
  UI.toast(
    "How to play",
    IS_TOUCH ? HOW_TO_PLAY_TOUCH : HOW_TO_PLAY_KEYBOARD,
    "info",
    HOW_TO_PLAY_SECONDS,
  );
}

// The player walks over to Thom unless already within this distance.
const ALARM_GREETING_DISTANCE = 3;
const ALARM_PLAYER_OFFSET = { x: 1.6, z: -1.8 };
const ALARM_CAMERA = { eyeHeight: 1.1, distance: 15 };
const PELL_ALARM_SPOT = { x: -16, z: -14, facing: 0.8 };
const ROOK_ALARM_SPOT = { x: -14.5, z: 2, facing: PI * 0.6 };
const ALARM_BELL_RINGS = 3;
const ROOK_ARRIVAL_OFFSET = { x: -2.0, z: -0.4 };
const PELL_ARRIVAL_OFFSET = { x: -0.6, z: -2.1 };
const PELL_TOWER_ERRAND = { x: -24, z: -19 };

type Character = NonNullable<ReturnType<typeof N>>;

interface AlarmCast {
  thom: Character;
  pell: Character;
  rook: Character;
}

async function greetThom({ thom }: AlarmCast): Promise<void> {
  if (
    Math.hypot(player.x - thom.x, player.z - thom.z) > ALARM_GREETING_DISTANCE
  ) {
    await walkTo(
      player,
      thom.x + ALARM_PLAYER_OFFSET.x,
      thom.z + ALARM_PLAYER_OFFSET.z,
      {
        speed: 3.2,
      },
    );
  }
  face(player, thom);
  face(thom, player);
  camFocus(
    (player.x + thom.x) / 2,
    thom.y + ALARM_CAMERA.eyeHeight,
    (player.z + thom.z) / 2,
    ALARM_CAMERA.distance,
  );
  await say(
    thom,
    `Travellers! Welcome to Emberwick, on the best night of the year.`,
  );
  await say(
    thom,
    `At dusk we light the lanterns from the Hearthstone, and at midnight, on the Long Field, every fire in the vale is lit anew from it. You've come on the right night.`,
  );
  await say(BR(), `Is there food at this lighting?`);
  await say(thom, `There is a great deal of food at this lighting.`);
}

async function pellAndRookRunIn({
  thom,
  pell,
  rook,
}: AlarmCast): Promise<void> {
  putAt(pell, PELL_ALARM_SPOT.x, PELL_ALARM_SPOT.z, PELL_ALARM_SPOT.facing);
  putAt(rook, ROOK_ALARM_SPOT.x, ROOK_ALARM_SPOT.z, ROOK_ALARM_SPOT.facing, {
    act: "spear",
  });
  AUDIO.bell?.(ALARM_BELL_RINGS);
  await say(pell, `ELDER! Elder Thom!`);
  walkTo(rook, thom.x + ROOK_ARRIVAL_OFFSET.x, thom.z + ROOK_ARRIVAL_OFFSET.z, {
    speed: 3,
  });
  await walkTo(
    pell,
    thom.x + PELL_ARRIVAL_OFFSET.x,
    thom.z + PELL_ARRIVAL_OFFSET.z,
    {
      speed: 5,
    },
  );
  face(pell, thom);
  face(thom, pell);
  face(rook, thom);
}

async function explainTheLoss({ thom, pell, rook }: AlarmCast): Promise<void> {
  await say(
    pell,
    `The Hearthstone — the cradle's empty! It's gone! And Master Orrin's gone, his bed's not been slept in, and the cage is… well, the cage is fine, Fizzwick's still in it, but—`,
  );
  await say(thom, `Gone? Gone where? Pell. Breathe.`);
  await say(
    rook,
    `I'll tell you where. Wil's prize pumpkins went missing last night, and there are footprints the size of washtubs all up the cave road. Troll.`,
  );
  thom.act = "shiver";
  await say(
    thom,
    `…Without the Hearthstone there's no Kindling. At midnight every fire in Emberwick goes out. And none of them will light again.`,
  );
  await say(BR(), `Won't light? Fire's fire. You strike a flint—`);
  await say(
    thom,
    `Not in this vale, Master Dwarf. For three hundred years every flame here has been the Hearthstone's child. When the year turns, it calls them home. And they go.`,
  );
  await say(EL(), `…So it is true.`);
  await say(
    rook,
    `I'm taking the watch up the cave road. If that troll's got it, I'll—`,
  );
  await say(thom, `Gently, Captain. Nobody goes into that cave with a spear.`);
}

async function sendToTower({ pell }: AlarmCast): Promise<void> {
  face(pell, player);
  await say(
    pell,
    `You… you're the travellers? A dwarf and an elf? Master Orrin left something. For you, I think. Please — come to the tower.`,
  );
  walkTo(pell, PELL_TOWER_ERRAND.x, PELL_TOWER_ERRAND.z, { speed: 4 });
  await say(
    "nar",
    `Pell hurries off toward Orrin's tower, at the north-west corner of the village.`,
  );
}

export async function sceneAlarm(): Promise<void> {
  if (q("main") !== 0 || SCENE.active) return;
  const cast: AlarmCast = {
    thom: N("thom")!,
    pell: N("pell")!,
    rook: N("rook")!,
  };
  await cutscene("alarm", async () => {
    await greetThom(cast);
    await pellAndRookRunIn(cast);
    await explainTheLoss(cast);
    await sendToTower(cast);
  });
  goHome(cast.pell);
  goHome(cast.rook);
  cast.thom.act = "shiver";
  qSet("main", 1);
  qSet("troll", 0);
}

const LANTERN_TOAST_SECONDS = 6;

export async function sceneLantern(): Promise<void> {
  const pell = N("pell")!;
  await cutscene("lantern", async () => {
    face(pell, player);
    await say(pell, `He left it on his workbench, with a note. Here.`);
    await say(
      "nar",
      `“For the stranger who walks with a dwarf and an elf. If it lights in your hand, you are the one I wrote to. If it doesn't, Pell, give it to the next one. And feed Fizzwick. —O.”`,
    );
    await say(pell, `He never said who. Or why. He never says why.`);
    G.flags.lantern = true;
    giveLantern();
    UI.buildSpellbar();
    await say(
      "nar",
      `The lantern is old brass and older glass, and it is cold. But when your hand closes on the handle, something in it stirs, like a cat that has heard its name.`,
    );
    await say(
      pell,
      `It's a wick-lantern. It drinks fire. It never once lit for me, in four years.`,
    );
    await say(
      pell,
      `Try the fire under my cauldron. Hold it close and… want it. That's all he ever told me.`,
    );
    await say(BR(), `You're very calm about the magic lantern.`);
    await say(EL(), `I am calm about most things.`);
  });
  qSet("main", 2);
  UI.toast(
    "Your lantern",
    "Stand by a fire and press F to draw its flame. Every kind of fire teaches the lantern something.",
    "info",
    LANTERN_TOAST_SECONDS,
  );
}

export async function sceneLit(): Promise<void> {
  const pell = N("pell")!;
  await cutscene("lit", async () => {
    await say(pell, `It… it LIT. Oh. Oh, he was right about you.`);
    await say(
      pell,
      `The undercroft — the cradle's down there, under us. There were candles burning beside it when it happened. Master always says candles remember. If you lit them again…`,
    );
    await say(
      EL(),
      `Hearth-flame mends. If the cold ever gets into you, your lantern can drive it out again.`,
    );
  });
  qSet("main", 3);
}
