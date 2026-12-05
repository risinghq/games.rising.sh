// The weigh-off's own little sounds (the shared blips cover the rest). With sound off, or before the first gesture lets
// an AudioContext start, a sound with a caption shows the caption instead.
import { UI } from "./ctx.js";

let ac: AudioContext | null = null,
  gestured = false;
addEventListener(
  "pointerdown",
  () => {
    gestured = true;
  },
  { capture: true, passive: true },
);
addEventListener(
  "keydown",
  () => {
    gestured = true;
  },
  { capture: true },
);

const CAPS: Record<string, string> = {
  giggle: "(giggling, somewhere in the corn)",
  fanfare: "a little fanfare",
  wahwah: "wah-wah-waaah",
  gasp: "the crowd gasps",
  drum: "a drumroll",
};

export function sfx(kind: string) {
  const api = UI.api;
  if (!api?.settings.sound || !gestured) {
    const c = CAPS[kind];
    if (api && c) api.caption(c);
    return;
  }
  try {
    const ctx = (ac ||= new (
      globalThis.AudioContext ?? Reflect.get(globalThis, "webkitAudioContext")
    )());
    if (ctx.state === "suspended") ctx.resume();
    const t0 = ctx.currentTime;
    const tone = (
      f0: number,
      f1: number,
      dur: number,
      type: OscillatorType = "sine",
      gain = 0.12,
      delay = 0,
    ) => {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t0 + delay);
      o.frequency.exponentialRampToValueAtTime(
        Math.max(30, f1),
        t0 + delay + dur,
      );
      g.gain.setValueAtTime(0.0001, t0 + delay);
      g.gain.exponentialRampToValueAtTime(gain, t0 + delay + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t0 + delay);
      o.stop(t0 + delay + dur + 0.05);
    };
    if (kind === "giggle")
      [1400, 1250, 1500, 1300, 1600].forEach((f, i) =>
        tone(f, f * 0.85, 0.07, "triangle", 0.05, i * 0.09),
      );
    else if (kind === "digit")
      tone(1800 + Math.random() * 600, 1700, 0.025, "square", 0.02);
    else if (kind === "flash") tone(2400, 900, 0.12, "sine", 0.08);
    else if (kind === "fanfare")
      [523, 659, 784, 1047].forEach((f, i) =>
        tone(f, f, 0.32, "triangle", 0.1, i * 0.11),
      );
    else if (kind === "wahwah")
      [392, 370, 349, 294].forEach((f, i) =>
        tone(f, f * 0.94, i === 3 ? 0.7 : 0.3, "sawtooth", 0.04, i * 0.32),
      );
    else if (kind === "gasp") {
      tone(300, 900, 0.5, "sawtooth", 0.025);
      tone(320, 980, 0.5, "sawtooth", 0.02, 0.03);
    } else if (kind === "heave") tone(180, 120, 0.28, "sawtooth", 0.06);
    else if (kind === "drum")
      for (let i = 0; i < 10; i++) tone(110, 70, 0.08, "sine", 0.08, i * 0.07);
  } catch {
    /* audio is best effort */
  }
  const c = CAPS[kind];
  if (c) api.caption(c);
}
