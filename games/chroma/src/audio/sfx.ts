import { STREAK_SCALE } from "./score";
import {
  SFX_LEVEL,
  fadeBus,
  hiss,
  musicBox,
  random,
  runningClock,
  sample,
  voice,
} from "./synth";

let sfxOn = true;

/** Sets the saved preference; the bus gain was set when the graph opened. */
export function initSfx(on: boolean): void {
  sfxOn = on;
}

export function setSfxEnabled(on: boolean): void {
  sfxOn = on;
  fadeBus("sfx", on ? SFX_LEVEL : 0, 0.05);
}

// Effects return early when nothing can play, so callers never check.
function now(): number | null {
  return sfxOn ? runningClock() : null;
}

const jitter = () => 0.94 + random() * 0.12;

export const sfx = {
  // The cork gun's pop.
  shoot() {
    const t = now();
    if (t === null) return;
    hiss(t, 0.05, "bandpass", 1700 * jitter(), 0.3, "sfx");
    voice(t, 520 * jitter(), "sine", 0.18, 0.003, 0.07, "sfx", undefined, 170);
  },
  // Wet paint, then a note that climbs the scale with the streak.
  splat(streak: number) {
    const t = now();
    if (t === null) return;
    sample("splat", 0.55, jitter());
    const note =
      STREAK_SCALE[Math.min(Math.max(streak - 1, 0), STREAK_SCALE.length - 1)]!;
    musicBox(t + 0.02, note, 0.3, "sfx", 0.16);
  },
  golden() {
    const t = now();
    if (t === null) return;
    sample("splat", 0.45, 1.1);
    [84, 88, 91, 96].forEach((n, i) =>
      musicBox(t + i * 0.06, n, 0.4, "sfx", 0.14),
    );
  },
  // Two rising bloops: the paints swirl together.
  mix() {
    const t = now();
    if (t === null) return;
    sample("splat", 0.35, 1.25);
    voice(t, 330, "sine", 0.16, 0.01, 0.16, "sfx", undefined, 620);
    voice(t + 0.11, 440, "sine", 0.14, 0.01, 0.18, "sfx", undefined, 880);
  },
  // A sour, sinking chord: too many paints make mud.
  ruin() {
    const t = now();
    if (t === null) return;
    sample("splat", 0.6, 0.62);
    voice(t, 220, "sawtooth", 0.09, 0.01, 0.5, "sfx", 900, 140);
    voice(t, 233, "sawtooth", 0.09, 0.01, 0.5, "sfx", 900, 148);
  },
  // Shooting a decoy knocks a wooden board.
  decoy() {
    const t = now();
    if (t === null) return;
    sample("plank", 0.8, jitter());
    voice(t, 140, "sine", 0.25, 0.005, 0.22, "sfx", undefined, 60);
  },
  // A slide whistle falling away.
  escape() {
    const t = now();
    if (t === null) return;
    voice(t, 900, "triangle", 0.1, 0.02, 0.4, "sfx", 3000, 380);
  },
  wave() {
    const t = now();
    if (t === null) return;
    [72, 76, 79, 84].forEach((n, i) =>
      musicBox(t + i * 0.1, n, i === 3 ? 0.9 : 0.2, "sfx", 0.15),
    );
  },
  gameOver() {
    const t = now();
    if (t === null) return;
    [79, 76, 72, 60].forEach((n, i) =>
      musicBox(t + i * 0.28, n, i === 3 ? 1.4 : 0.3, "sfx", 0.15),
    );
  },
  record() {
    const t = now();
    if (t === null) return;
    [72, 76, 79, 84, 88, 91].forEach((n, i) =>
      musicBox(t + 1.3 + i * 0.07, n, 0.5, "sfx", 0.13),
    );
  },
  click() {
    const t = now();
    if (t === null) return;
    voice(t, 1250, "sine", 0.1, 0.002, 0.05, "sfx");
    hiss(t, 0.02, "highpass", 4000, 0.06, "sfx");
  },
};
