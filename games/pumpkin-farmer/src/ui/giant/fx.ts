// The Giant's little sounds (a pitched knock, the tape's zip) and the floaters over her.
import type { Api } from "../types.js";
import { GX, GZ } from "./state.js";

declare global {
  var webkitAudioContext: typeof AudioContext | undefined;
}

let ac: AudioContext | null = null;
/** The foundation's blips cover the rest. Audio is best effort: any failure is silent. */
export function sfx(api: Api, kind: string, pitch = 1) {
  if (!api.settings.sound) return;
  try {
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!ac && AC) ac = new AC();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume();
    const t0 = ac.currentTime,
      g = ac.createGain(),
      o = ac.createOscillator();
    g.connect(ac.destination);
    if (kind === "knock") {
      // a hollow thunk: denser is deeper
      o.type = "sine";
      o.frequency.setValueAtTime(150 * pitch, t0);
      o.frequency.exponentialRampToValueAtTime(55 * pitch, t0 + 0.28);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
    } else if (kind === "tape") {
      // the tape ratchets out over her back
      o.type = "square";
      o.frequency.setValueAtTime(900, t0);
      o.frequency.exponentialRampToValueAtTime(1500, t0 + 0.5);
      const lfo = ac.createOscillator(),
        lg = ac.createGain();
      lfo.frequency.value = 38;
      lg.gain.value = 0.05;
      lfo.connect(lg);
      lg.connect(g.gain);
      lfo.start(t0);
      lfo.stop(t0 + 0.55);
      g.gain.setValueAtTime(0.03, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
    } else if (kind === "thanks") {
      // barely there
      o.type = "sine";
      o.frequency.setValueAtTime(1760, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
    }
    o.connect(g);
    o.start(t0);
    o.stop(t0 + 0.7);
  } catch {
    /* audio is best effort */
  }
}

/** A world point on her, `y` up. */
export const at = (y = 2.2) => ({ x: GX, y, z: GZ });
export const float = (api: Api, text: string, cls = "", y = 3) =>
  api.R?.fx?.({ type: "float", text, cls, ...at(y) });
