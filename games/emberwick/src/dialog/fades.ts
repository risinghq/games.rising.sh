import { UI } from "../registry/ui.js";
import { wait } from "./waits.js";

const FADE_SECONDS = 0.6;

export async function fadeOut(sec = FADE_SECONDS): Promise<void> {
  UI.fade(1, sec);
  await wait(sec);
}
export async function fadeIn(sec = FADE_SECONDS): Promise<void> {
  UI.fade(0, sec);
  await wait(sec);
}
