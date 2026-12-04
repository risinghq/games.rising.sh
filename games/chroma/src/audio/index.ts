import type Phaser from "phaser";
import { newSeed } from "../run";
import { initMusic, scheduleBeats } from "./music";
import { initSfx } from "./sfx";
import { openGraph, reseed } from "./synth";

export { SAMPLES } from "./synth";
export {
  duckMusic,
  setIntensity,
  setMusicEnabled,
  startMusic,
  stopMusic,
} from "./music";
export { setSfxEnabled, sfx } from "./sfx";

export function initAudio(
  scene: Phaser.Scene,
  music: boolean,
  sfx: boolean,
): void {
  reseed(newSeed());
  initMusic(music);
  initSfx(sfx);
  if (openGraph(scene, music, sfx)) setInterval(scheduleBeats, 50);
}
