// Little sounds of our own: Hal's howl, the till's drawer, the honk of a car turning back.
import type { Api } from "../types.js";

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

let ac: AudioContext | null = null;
export function sfx(api: Api, kind: string, pitch = 1) {
  if (!api.settings.sound) return;
  try {
    const AC: typeof AudioContext | undefined =
      globalThis.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    ac ||= new AC();
    if (ac.state === "suspended") void ac.resume();
    const t0 = ac.currentTime,
      g = ac.createGain(),
      o = ac.createOscillator();
    g.connect(ac.destination);
    o.connect(g);
    if (kind === "howl") {
      // "Awooo": a rising, wavering sine
      o.type = "sine";
      o.frequency.setValueAtTime(330 * pitch, t0);
      o.frequency.exponentialRampToValueAtTime(620 * pitch, t0 + 0.35);
      o.frequency.exponentialRampToValueAtTime(480 * pitch, t0 + 1.0);
      const lfo = ac.createOscillator(),
        lg = ac.createGain();
      lfo.frequency.value = 6;
      lg.gain.value = 14;
      lfo.connect(lg);
      lg.connect(o.frequency);
      lfo.start(t0);
      lfo.stop(t0 + 1.1);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.09, t0 + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.05);
    } else if (kind === "drawer") {
      // the cash drawer slides out under the ching
      o.type = "triangle";
      o.frequency.setValueAtTime(220, t0);
      o.frequency.exponentialRampToValueAtTime(110, t0 + 0.09);
      g.gain.setValueAtTime(0.08, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
    } else if (kind === "honk") {
      o.type = "square";
      o.frequency.setValueAtTime(392, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.03, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
    }
    o.start(t0);
    o.stop(t0 + 1.2);
  } catch {
    /* audio is best effort */
  }
}
