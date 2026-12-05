import { Fdn } from "./fdn";
import { gauss } from "./random";
import { taps, type Taps } from "./taps";

/** Direct-sound gain at 10 cm: the modem's −15 dBFS band reaches the other microphone at about −55 dBFS. */
export const DIRECT_10CM = 0.01;
/** The room's diffuse field and early-reflection cluster, in energy relative to the 10 cm direct sound. */
const DIFFUSE_DB = -25;
const CLUSTER_DB = -22;
/** Speed of sound (m/s). */
export const SOUND_SPEED = 343;

/** What a speaker's sound goes through to reach the other phone. */
export interface PeerPath {
  taps: Taps;
  /** The diffuse tail, fed the speaker `predelay` samples late. */
  fdn: Fdn;
  predelay: number;
}

/**
 * The peer path from a speaker (at its rate `sr`): the direct sound, the
 * 8–15 ms cluster, early diffuse reflections from 2 ms, and the tail (the
 * FDN). The diffuse energy decays as e^{−13.8·t/RT60} from 2 ms on; the
 * sparse taps carry its share before the tail's first returns (34 ms), the
 * tail the rest.
 */
export function peerPath(
  sr: number,
  distanceCm: number,
  rt60: number,
  r: () => number,
): PeerPath {
  const direct = DIRECT_10CM * (10 / distanceCm);
  const list: [number, number][] = [[0, direct]];
  const ref = DIRECT_10CM * DIRECT_10CM;
  const nc = 8;
  const cl: [number, number][] = [];
  let ec = 0;
  for (let i = 0; i < nc; i++) {
    const g = gauss(r);
    cl.push([Math.round((0.008 + 0.007 * r()) * sr), g]);
    ec += g * g;
  }
  const sc = Math.sqrt((ref * Math.pow(10, CLUSTER_DB / 10)) / ec);
  for (const [d, g] of cl) list.push([d, g * sc]);
  const k = 13.8 / rt60;
  const t0 = 0.002;
  const t1 = 0.034;
  const total = ref * Math.pow(10, DIFFUSE_DB / 10);
  const early = total * (1 - Math.exp(-k * (t1 - t0)));
  const nd = 30;
  const df: [number, number][] = [];
  let ed = 0;
  for (let i = 0; i < nd; i++) {
    const t = t0 + r() * (t1 - t0);
    const g = gauss(r) * Math.exp((-k / 2) * t);
    df.push([Math.round(t * sr), g]);
    ed += g * g;
  }
  const sd = Math.sqrt(early / ed);
  for (const [d, g] of df) list.push([d, g * sd]);
  // the tail: its first returns arrive at predelay + 30 ms ≈ t1
  const fdn = new Fdn(sr, rt60);
  const e = fdn.energy(Math.round(1.5 * rt60 * sr));
  fdn.scale = Math.sqrt((total - early) / e);
  return { taps: taps(list), fdn, predelay: Math.round(0.004 * sr) };
}

/** The own path: the speaker a few centimetres from its microphone, the phone's body and the table (the room's tail is added on its own). */
export function ownPath(sr: number, gain: number, r: () => number): Taps {
  const list: [number, number][] = [[0, gain]];
  for (let i = 0; i < 3; i++)
    list.push([
      Math.round((0.0004 + 0.0025 * r()) * sr),
      gain * 0.2 * gauss(r),
    ]);
  return taps(list);
}
