import { guardFir } from "../../../core/guard-fir";
import type { BandPlan } from "../../transport";
import { Biquad } from "./biquad";
import { mulberry } from "./random";

/** Synthesised game audio (explosions, blips, a music bed, hats), through the band guard, looped. */
function gameAudio(
  sr: number,
  seconds: number,
  rmsDb: number,
  plan: BandPlan,
  seed: number,
): Float32Array {
  const r = mulberry(seed);
  const n = Math.round(seconds * sr);
  const x = new Float64Array(n);
  // music bed: a bass note and a square-ish lead (odd harmonics to 5) every quarter second
  for (let note = 0; note < seconds * 4; note++) {
    const f0 = 55 * Math.pow(2, Math.floor(r() * 24) / 12);
    const lead = 440 * Math.pow(2, Math.floor(r() * 24) / 12);
    const a = Math.round((note / 4) * sr);
    const z = Math.min(n, a + Math.round(0.25 * sr));
    for (let i = a; i < z; i++) {
      const t = (i - a) / sr;
      const env = Math.exp(-t * 6);
      const p = 2 * Math.PI * lead * t;
      x[i] =
        x[i]! +
        0.3 * env * Math.sin(2 * Math.PI * f0 * t) +
        0.08 * env * (Math.sin(p) + Math.sin(3 * p) / 3 + Math.sin(5 * p) / 5);
    }
  }
  // explosions (decaying noise, low-passed by a one-pole) and hats (differenced noise)
  for (let e = 0; e < seconds * 1.5; e++) {
    const a = Math.floor(r() * n);
    const len = Math.round((0.2 + 0.4 * r()) * sr);
    const hat = r() < 0.5;
    let lp = 0;
    let prev = 0;
    for (let i = a; i < Math.min(n, a + len); i++) {
      const t = (i - a) / sr;
      const w = 2 * r() - 1;
      lp += 0.08 * (w - lp);
      const v = hat ? w - prev : lp * 4;
      prev = w;
      x[i] = x[i]! + (hat ? 0.08 : 0.8) * Math.exp(-t * (hat ? 30 : 5)) * v;
    }
  }
  // blips: short square waves at 880 and 1800 Hz
  for (let b = 0; b < seconds * 2; b++) {
    const a = Math.floor(r() * n);
    const f = r() < 0.5 ? 880 : 1800;
    for (let i = a; i < Math.min(n, a + Math.round(0.06 * sr)); i++)
      x[i] =
        x[i]! +
        0.1 * (Math.sin((2 * Math.PI * f * (i - a)) / sr) >= 0 ? 1 : -1);
  }
  // the guard: high-pass ~300 Hz, then the game's FIR (high plan: flat to 8 kHz, 70 dB down from 9.5 kHz; low: 4 kHz, 60 dB from 5 kHz)
  const hp1 = new Biquad(sr, 300, true);
  const hp2 = new Biquad(sr, 300, true);
  for (let i = 0; i < n; i++) x[i] = hp2.run(hp1.run(x[i]!));
  const fir = guardFir(sr, plan);
  // circular convolution (the loop has no seam): the input with its end copied in front
  const L = fir.length;
  const xp = new Float64Array(n + L);
  xp.set(x.subarray(n - L), 0);
  xp.set(x, L);
  const y = new Float32Array(n);
  let e = 0;
  for (let i = 0; i < n; i++) {
    let acc = 0;
    for (let k = 0; k < L; k++) acc += fir[k]! * xp[L + i - k]!;
    y[i] = acc;
    e += acc * acc;
  }
  const scale = Math.pow(10, rmsDb / 20) / Math.sqrt(e / n);
  for (let i = 0; i < n; i++) y[i] = y[i]! * scale;
  return y;
}

/** The game-audio loop at unit RMS, made once per rate and guard (each phone starts it at its own seeded place). */
const gameLoops = new Map<string, Float32Array>();
export function gameLoop(sr: number, plan: BandPlan): Float32Array {
  const key = `${sr}:${plan}`;
  let g = gameLoops.get(key);
  if (!g) {
    g = gameAudio(sr, 4, 0, plan, 0x3c6ef372);
    gameLoops.set(key, g);
  }
  return g;
}
