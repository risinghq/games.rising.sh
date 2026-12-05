/**
 * A simulated room for two phones (SOUND-DUEL.md "Modules", tests/link-modem):
 * a seeded, sample-level, streaming model of what each phone's microphone
 * hears while both transmit. Each phone runs its own endpoint (a ModemCore,
 * or anything with process(input, output, frame)) in 128-frame blocks at its
 * own sample rate and clock; the room steps whichever phone's next block
 * comes first in true time, so every sound arrives through causal paths.
 *
 * Per phone:
 *  - a sample rate (44.1 or 48 kHz), a clock skew (ppm) and output and input
 *    latencies (speaker after process(), and microphone before it);
 *  - a speaker: the modem's output plus optional game audio, either the
 *    built-in jammer (synthesised explosions, blips, music and hats, put
 *    through the band guard as SOUND-DUEL.md specifies it: a 300 Hz
 *    high-pass and the game's own guard FIR, src/core/guard-fir.ts, then set
 *    to an RMS level) or a loop the caller made (tests/link-guard.test.ts
 *    plays a battle mix through a model of the whole guard chain), then a
 *    polynomial nonlinearity (h2, h3, h5) computed at twice the rate so its
 *    products above Nyquist don't fold back into the bands (in a real
 *    speaker they are ultrasound, and the microphone's anti-alias filter
 *    removes them);
 *  - the own path, 15–40 dB louder than the peer's direct sound: the speaker
 *    to its own microphone a few centimetres away, with a small IR, at the
 *    measured round trip (75 ms by default);
 *  - the peer path: the direct sound (∝ 1/distance), a cluster of
 *    reflections 8–15 ms after it and a diffuse decay (sparse early
 *    reflections, then a feedback delay network; RT60 0.3–0.5 s), both of
 *    fixed level (the room's, so the farther the phones the more they
 *    dominate), then resampled onto the listener's rate and clock with a
 *    windowed sinc;
 *  - microphone noise, an optional band limit (low-pass), clipping at ±1,
 *    and injected capture gaps: input zeros, or a frame-counter jump (the
 *    audio thread missed J frames: nothing rendered, nothing captured);
 *  - optional screen taps: the player's fingers on this phone's glass, which
 *    its own microphone hears as clicks (see TAP_MS).
 *
 * Calibration. The peer path's levels are tuned so the radio probe's own
 * analysis (21.3 ms symbols, 5.3 ms prefix) reads an effective SNR of about
 * 17–31 dB at 10 cm and 9–19 dB at 30 cm, the range measured between two
 * phones in October 2026 (tests/link-modem.test.ts checks it).
 *
 * Nothing here reads a clock or Math.random: one seed decides the room.
 */
import { DIRECT_10CM, SOUND_SPEED, ownPath, peerPath } from "./paths";
import { Phone, type RoomEndpoint, type RoomSide } from "./phone";
import { BLOCK, MASK } from "./ring";
import { NOISE, gaussTable, mulberry } from "./random";
import { HALF, PHASES, sincTable } from "./resample";

export { type RoomEndpoint, type RoomSide, type ScreenTaps } from "./phone";
export { type SpeakerModel } from "./speaker";

export interface RoomOptions {
  seed?: number;
  /** Phone-to-phone distance (cm, default 20). */
  distanceCm?: number;
  /** Reverberation time (s, default a seeded 0.3–0.5). */
  rt60?: number;
  a?: RoomSide;
  b?: RoomSide;
}

export class Room {
  private readonly phones: [Phone, Phone];
  /** Called after each block a phone processes. */
  onBlock: ((side: 0 | 1, frame: number) => void) | null = null;
  readonly distanceCm: number;
  readonly rt60: number;
  /** Peer-path acoustic delay of the direct sound (s). */
  readonly direct: number;
  private readonly tables: [Float32Array, Float32Array];
  private readonly noise = gaussTable();
  private now = 0;

  constructor(o: RoomOptions, a: RoomEndpoint, b: RoomEndpoint) {
    const seed = o.seed ?? 1;
    const r = mulberry(seed);
    this.distanceCm = o.distanceCm ?? 20;
    this.rt60 = o.rt60 ?? 0.3 + 0.2 * r();
    this.phones = [
      new Phone(o.a ?? {}, seed * 2 + 11, a),
      new Phone(o.b ?? {}, seed * 2 + 12, b),
    ];
    this.direct = this.distanceCm / 100 / SOUND_SPEED;
    const sides = [o.a ?? {}, o.b ?? {}];
    for (const i of [0, 1] as const) {
      const p = this.phones[i];
      const path = peerPath(
        p.sr,
        this.distanceCm,
        this.rt60,
        mulberry(seed * 7 + 31 * i + 3),
      );
      p.peer = path.taps;
      p.fdn = path.fdn;
      p.predelay = path.predelay;
      // the own path: the peer's direct level at this mic, raised by ownDb, after the round trip
      const own =
        DIRECT_10CM *
        (10 / this.distanceCm) *
        Math.pow(10, (sides[i]!.ownDb ?? 30) / 20);
      p.ownDelay = Math.round((p.outLat + p.inLat + 0.0003) * p.sr);
      p.own = ownPath(p.sr, own, mulberry(seed * 13 + 7 * i + 5));
    }
    // resampling cut-off: below both Nyquists, in cycles per source sample
    const fc = (src: Phone, dst: Phone) =>
      (0.46 * Math.min(src.sr, dst.sr)) / src.sr;
    this.tables = [
      sincTable(fc(this.phones[1], this.phones[0])),
      sincTable(fc(this.phones[0], this.phones[1])),
    ];
  }

  /** True time (s) the room has run to. */
  get time(): number {
    return this.now;
  }

  /** The next block's frame on a phone. */
  frame(side: 0 | 1): number {
    return this.phones[side].frame;
  }

  /** True time of a phone's frame. */
  timeOf(side: 0 | 1, frame: number): number {
    return this.phones[side].time(frame);
  }

  /** A phone's own clock (its frame counter, in ms) at true time t (default: now). */
  localMs(side: 0 | 1, t = this.now): number {
    const p = this.phones[side];
    return Math.max(0, ((t - p.t0) * p.rate * 1000) / p.sr);
  }

  /** A phone's sample rate. */
  sampleRate(side: 0 | 1): number {
    return this.phones[side].sr;
  }

  /** Swap a phone's endpoint (a fresh modem, say), from its next block. */
  setEndpoint(side: 0 | 1, e: RoomEndpoint): void {
    this.phones[side].endpoint = e;
  }

  /** The input frame at which `to` hears the direct sound of `from`'s output frame (fractional). */
  arrival(from: 0 | 1, outFrame: number): number {
    const p = this.phones[from];
    const q = this.phones[1 - from]!;
    const t =
      p.time(outFrame + (p.speaker?.K ?? 0)) + p.outLat + this.direct + q.inLat;
    return (t - q.t0) * q.rate;
  }

  /** A phone's own round trip (s): from process() output to the same sound in its input. */
  loopback(side: 0 | 1): number {
    const p = this.phones[side];
    return (p.ownDelay + (p.speaker?.K ?? 0)) / p.sr;
  }

  /** Zero a phone's microphone input for `ms` from its next block (a capture gap). */
  captureGap(side: 0 | 1, ms: number): void {
    const p = this.phones[side];
    p.zeros.push([p.frame, p.frame + Math.round((ms / 1000) * p.sr)]);
  }

  /** Make a phone's frame counter jump by `ms` at its next block (frames never rendered or captured). */
  jump(side: 0 | 1, ms: number): void {
    this.phones[side].jump += Math.round((ms / 1000) * this.phones[side].sr);
  }

  /** Run the room `seconds` of true time forward. */
  run(seconds: number): void {
    const until = this.now + seconds;
    const a = this.phones[0];
    const b = this.phones[1];
    for (;;) {
      const ta = a.time(a.frame);
      const tb = b.time(b.frame);
      const side: 0 | 1 = ta <= tb ? 0 : 1;
      const t = Math.min(ta, tb);
      if (t >= until) break;
      this.step(side);
    }
    this.now = until;
  }

  private step(side: 0 | 1): void {
    const p = this.phones[side];
    if (p.jump > 0) {
      // the audio thread stalled: the speaker is silent (bar the game), the input lost
      const J = p.jump;
      p.jump = 0;
      for (let i = 0; i < J; i += BLOCK)
        p.speak(null, p.frame + i, Math.min(BLOCK, J - i));
      p.frame += J;
    }
    const f = p.frame;
    this.hear(side, f);
    p.out.fill(0);
    p.endpoint.process(p.mic, p.out, f);
    p.speak(p.out, f, BLOCK);
    p.frame = f + BLOCK;
    this.onBlock?.(side, f);
  }

  /** The microphone block of phone `side` at frames [f, f + 128). */
  private hear(side: 0 | 1, f: number): void {
    const p = this.phones[side];
    const q = this.phones[1 - side]!;
    const mic = p.mic;
    // own path
    const { d, g } = p.own;
    const spk = p.spk;
    mic.fill(0);
    for (let k = 0; k < d.length; k++) {
      const base = (f - p.ownDelay - d[k]!) & MASK;
      const gk = g[k]!;
      for (let i = 0; i < BLOCK; i++) mic[i] = mic[i]! + gk * spk[base + i]!;
    }
    // the room's tail of its own sound
    const tail = p.tail;
    const tb = (f - p.ownDelay) & MASK;
    for (let i = 0; i < BLOCK; i++) mic[i] = mic[i]! + tail[tb + i]!;
    // peer path: the other phone's far signal, resampled onto this phone's clock
    const table = this.tables[side];
    const far = q.far;
    const lag = p.inLat + this.direct + q.outLat;
    const pos0 = (p.time(f) - lag - q.t0) * q.rate;
    const step = q.rate / p.rate;
    const W = 2 * HALF;
    for (let i = 0; i < BLOCK; i++) {
      const pos = pos0 + i * step;
      const k0 = Math.floor(pos);
      if (k0 < HALF) continue;
      const o = (((pos - k0) * PHASES + 0.5) | 0) * W;
      const base = (k0 - HALF + 1) & MASK;
      let acc = 0;
      for (let j = 0; j < W; j++) acc += table[o + j]! * far[base + j]!;
      mic[i] = mic[i]! + acc;
    }
    // noise, screen taps, band limit, clipping, gaps
    const nz = this.noise;
    const at = Math.floor(p.rand() * NOISE);
    const sd = p.noise;
    for (let i = 0; i < BLOCK; i++) mic[i] = mic[i]! + sd * nz[at + i]!;
    if (p.screenTaps) p.addScreenTaps(f, nz);
    if (p.lp)
      for (let i = 0; i < BLOCK; i++)
        mic[i] = p.lp[1].run(p.lp[0].run(mic[i]!));
    for (let i = 0; i < BLOCK; i++) mic[i] = Math.min(1, Math.max(-1, mic[i]!));
    for (let z = 0; z < p.zeros.length; z++) {
      const [a, b] = p.zeros[z]!;
      for (let i = 0; i < BLOCK; i++) if (f + i >= a && f + i < b) mic[i] = 0;
    }
    while (p.zeros.length && p.zeros[0]![1] <= f) p.zeros.shift();
  }
}
