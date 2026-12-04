import { BEAT, CHORDS, MELODY, PROGRESSION, freq } from "./score";
import {
  MUSIC_LEVEL,
  fadeBus,
  hiss,
  musicBox,
  runningClock,
  voice,
} from "./synth";

let musicOn = true;
let playing = false;
let ducked = false;
let step = 0;
let nextBeat = 0;
let tempo = 1;
let intensity = 1;

/** Sets the saved preference; the bus gain was set when the graph opened. */
export function initMusic(on: boolean): void {
  musicOn = on;
}

export function setMusicEnabled(on: boolean): void {
  musicOn = on;
  applyMusicLevel();
}

function applyMusicLevel() {
  const level = musicOn && playing ? MUSIC_LEVEL * (ducked ? 0.35 : 1) : 0;
  fadeBus("music", level, 0.15);
}

export function startMusic(): void {
  if (playing) return;
  playing = true;
  step = 0;
  nextBeat = 0;
  applyMusicLevel();
}

export function stopMusic(): void {
  playing = false;
  applyMusicLevel();
}

// Paused games keep the tune going quietly.
export function duckMusic(on: boolean): void {
  ducked = on;
  applyMusicLevel();
}

// Later waves play faster and add a ticking hi-hat.
export function setIntensity(wave: number): void {
  intensity = wave;
  tempo = Math.min(1.3, 1 + 0.04 * (wave - 1));
}

// Look-ahead scheduler: queue every beat that falls in the next 150 ms. A
// suspended context queues nothing, and a late timer skips the missed beats
// instead of playing them in a burst.
export function scheduleBeats(): void {
  const now = runningClock();
  if (now === null || !playing) return;
  if (nextBeat < now) nextBeat = now + 0.05;
  while (nextBeat < now + 0.15) {
    playBeat(step, nextBeat);
    nextBeat += BEAT / tempo;
    step = (step + 1) % MELODY.length;
  }
}

function playBeat(i: number, t: number) {
  const beat = i % 3;
  const chord = CHORDS[PROGRESSION[Math.floor(i / 3)]!]!;
  const beatLen = BEAT / tempo;
  if (beat === 0) voice(t, freq(chord.bass), "sine", 0.22, 0.01, 0.5, "music");
  else
    for (const note of chord.triad)
      voice(t, freq(note), "triangle", 0.035, 0.005, 0.16, "music", 1800);
  const note = MELODY[i]!;
  if (note > 0) {
    let held = 1;
    while (MELODY[(i + held) % MELODY.length] === 0) held++;
    musicBox(t, note, held * beatLen, "music", 0.13);
  }
  if (intensity >= 3)
    hiss(t, 0.03, "highpass", 7000, beat === 0 ? 0.05 : 0.03, "music");
}
