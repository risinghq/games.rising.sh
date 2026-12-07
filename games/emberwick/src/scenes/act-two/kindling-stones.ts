import { rnd } from "../../core/shared.js";
import { SITES } from "../../regions/region-types-paths.js";
import { PS, _pc } from "../../systems/particles.js";
import { UI } from "../../registry/ui.js";
import { G, qSet } from "../../state.js";
import { wait } from "../../dialog/waits.js";
import { say } from "../../dialog/dialogue.js";
import { cutscene } from "../../dialog/cutscene.js";
import { camFocus } from "../../dialog/camera.js";
import { setFireLit } from "../../magic/fire/index.js";
import { ring } from "../../magic/effects.js";
import { AUDIO } from "../../audio/audio.js";
import type { StoryFire, StoryXYZ } from "../../story/types-and-helpers.js";
import { BR, EL } from "../../story/types-and-helpers.js";
import { openSlab } from "../../setup/barrow.js";
import { STATE, STONE_ORDER } from "../shared.js";

export function stoneKindled(fire: StoryFire): void {
  if (G.flags.stonesSolved) return;
  const puzzleStep = fire.puzzle;
  if (puzzleStep === STONE_ORDER[STATE.stoneStep]) {
    STATE.stoneStep++;
    AUDIO.chime?.(STATE.stoneStep);
    if (STATE.stoneStep === 7) sceneStones();
    return;
  }
  STATE.stoneStep = 0;
  STATE.stoneFails++;
  setTimeout(() => {
    for (const s of SITES.circle.stones)
      if (s.fire.lit) {
        setFireLit(s.fire, false, true);
        for (let i = 0; i < 10; i++)
          PS.n.spawn(
            s.fire.x,
            s.fire.y + 0.2,
            s.fire.z,
            rnd(-0.5, 0.5),
            rnd(0.5, 1.2),
            rnd(-0.5, 0.5),
            0.9,
            0.2,
            0.5,
            _pc.set(0x8aa8c8),
            0.5,
            0,
            {},
          );
      }
    AUDIO.fizzle?.();
    UI.toast(
      "The stones go dark",
      "The ghost-fires gutter out together. Not that order.",
      "cold",
      3,
    );
    if (STATE.stoneFails === 2)
      UI.bubble(
        EL(),
        G.flags.readAltar
          ? "East first, where the sun rises. Then round the way the sun goes."
          : "The altar. There is something carved on the altar.",
        5,
      );
  }, 350);
}
async function sceneStones(): Promise<void> {
  G.flags.stonesSolved = true;
  await cutscene("stones", async () => {
    const circle: StoryXYZ = SITES.circle,
      barrowDoor: StoryXYZ = SITES.barrowDoor;
    camFocus(circle.x, circle.y + 1.5, circle.z, 21);
    AUDIO.chime?.(6);
    ring(circle.x, circle.y + 0.1, circle.z, 1, 12, 1.6, 0x9ad8ff);
    await wait(1.3);
    await say(
      "nar",
      `All seven fires burn blue and steady. Somewhere to the north-west, stone grinds on stone.`,
    );
    camFocus(barrowDoor.x + 2, barrowDoor.y + 1.2, barrowDoor.z, 16);
    await wait(0.8);
    openSlab();
    await wait(2.6);
    await say(EL(), `The founders' door is open.`);
    await say(BR(), `I want it noted that I am not happy about this.`);
  });
  qSet("main", 8);
}
