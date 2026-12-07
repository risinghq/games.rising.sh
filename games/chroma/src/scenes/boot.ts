import Phaser from "phaser";
import { bakeArt } from "../art";
import { initAudio, SAMPLES } from "../audio";
import { profile, syncProfile } from "../profile";

const ACCOUNT_WAIT_MS = 1500;

// One plain question, asked once: both this device and the account hold runs.
const askWhichSave = () =>
  window.confirm(
    "Your account has a saved Chroma record, and so does this device.\n\nOK uses the account's. Cancel keeps this device's and replaces the account's.",
  )
    ? "account"
    : "device";

export class Boot extends Phaser.Scene {
  constructor() {
    super("boot");
  }

  preload() {
    const { width, height } = this.scale;
    const bar = this.add
      .rectangle(width / 2 - 200, height / 2, 0, 16, 0xffd23f)
      .setOrigin(0, 0.5);
    this.add
      .rectangle(width / 2, height / 2, 404, 20)
      .setStrokeStyle(2, 0xffffff);
    this.load.on("progress", (p: number) => (bar.width = 400 * p));

    for (const atlas of ["objects", "stall", "hud"]) {
      this.load.atlasXML(atlas, `atlas/${atlas}.png`, `atlas/${atlas}.xml`);
    }
    for (const sound of SAMPLES) this.load.audio(sound, `sfx/${sound}.ogg`);
  }

  create() {
    bakeArt(this);
    // A slow account never holds the menu back: after the wait the game plays
    // on this device's save and the account catches up on the next change.
    const joined = Promise.race([
      syncProfile(askWhichSave),
      new Promise((resolve) => setTimeout(resolve, ACCOUNT_WAIT_MS)),
    ]).catch(() => undefined);
    void joined.then(() => {
      const { settings } = profile();
      initAudio(this, settings.music, settings.sfx);
      this.scene.start("menu");
    });
  }
}
