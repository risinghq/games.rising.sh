// fallow-ignore-file unused-class-member
import type { BandPlan } from "../../transport";
import { Biquad } from "./biquad";
import type { Fdn } from "./fdn";
import { gameLoop } from "./game-audio";
import { BLOCK, MASK, RING } from "./ring";
import { NOISE, mulberry } from "./random";
import { DEFAULT_SPEAKER, Speaker, type SpeakerModel } from "./speaker";
import { taps, type Taps } from "./taps";

/** Anything that renders a block of output from a block of input (a ModemCore). */
export interface RoomEndpoint {
  process(input: Float32Array, output: Float32Array, frame?: number): void;
}

export interface RoomSide {
  /** Hz (default 48000). */
  sampleRate?: number;
  /** This phone's clock runs fast by this much (default 0). */
  ppm?: number;
  /** process() output → speaker, and microphone → process() input (ms; defaults 30 and 45: a 75 ms round trip). */
  outLatencyMs?: number;
  inLatencyMs?: number;
  /** True time of this phone's frame 0 (ms; default a seeded 0–200 ms, so the phones' symbols don't line up). */
  startMs?: number;
  /** The own path's level over the peer's direct sound at this microphone (dB, default 30). */
  ownDb?: number;
  /** The whole speaker's level (dB, default 0): far below 0 is sound gone to the earpiece or a headset, heard by neither microphone. */
  outputDb?: number;
  /** Microphone noise, standard deviation per sample (default 1e-5, about −100 dBFS). */
  noise?: number;
  /** A band limit at the microphone (two RBJ low-pass sections), Hz. */
  lowpassHz?: number;
  /** Game audio at the speaker, RMS dBFS after the guard (default none): the built-in jammer. */
  jammerDb?: number | null;
  /**
   * Game audio at the speaker as the caller made it, in place of the built-in
   * jammer: samples at this phone's rate, already through the guard and at
   * their final level (full scale ±1), looped from a seeded place.
   */
  game?: Float32Array | null;
  /** Which plan's guard FIR the game audio went through (default "high"). */
  guard?: BandPlan;
  /** Speaker nonlinearity (default: harmonics about 40–60 dB down at the modem's level); null for a linear speaker. */
  speaker?: SpeakerModel | null;
  /** Screen taps at this phone, heard by its own microphone (default none). */
  screenTaps?: ScreenTaps | null;
}

/**
 * Screen taps: clicks at seeded random times (a Poisson process, none within
 * another), each a burst of white noise decaying over TAP_MS. A white click
 * reaches all the modem's bands alike: its power within a 3 kHz band (the
 * high plan's) over its 3 ms is about `db` − 17 dB, within a 1.5 kHz band
 * (the low plan's) `db` − 20. A real tap's sound is mostly below 9 kHz (a
 * burst at about 8 kHz, then 4 kHz, then a thump: Shumailov et al.,
 * "Hearing your touch", 2019): quieter than this in the high plan's bands,
 * perhaps not in the low plan's guest band (8–9.5 kHz). How loud taps
 * really are at a phone's own microphone is not measured yet.
 */
export interface ScreenTaps {
  /** Taps a second, on average. */
  perSecond: number;
  /** The click's level as it starts: the RMS of its noise at onset (dBFS). */
  db: number;
}

/** A tap's decay time constant and length (ms). */
const TAP_TAU_MS = 1;
const TAP_MS = 3;

/** One phone in the room. */
export class Phone {
  readonly sr: number;
  /** Samples per true second. */
  readonly rate: number;
  readonly t0: number;
  readonly outLat: number;
  readonly inLat: number;
  endpoint: RoomEndpoint;
  /** The next block's frame. */
  frame = 0;
  /** Speaker signal, by output frame (doubled ring). */
  readonly spk = new Float32Array(2 * RING);
  /** The speaker through the peer path's IR (at this phone's rate), by output frame: what the other phone resamples (doubled ring). */
  readonly far = new Float32Array(2 * RING);
  /** The room's diffuse tail of this speaker (doubled ring): part of the peer path, and of the own path. */
  readonly tail = new Float32Array(2 * RING);
  fdn: Fdn | null = null;
  /** The tail is fed the speaker this many samples late. */
  predelay = 0;
  private readonly acc = new Float64Array(BLOCK);
  private readonly blk = new Float32Array(BLOCK);
  readonly mic = new Float32Array(BLOCK);
  readonly out = new Float32Array(BLOCK);
  ownDelay = 0;
  own: Taps = taps([]);
  peer: Taps = taps([]);
  noise: number;
  readonly speaker: Speaker | null;
  readonly outGain: number;
  readonly jam: Float32Array | null;
  private readonly jamGain: number;
  private jamPos = 0;
  readonly lp: [Biquad, Biquad] | null;
  readonly rand: () => number;
  /** Pending: a frame jump, and capture gaps (input frames [from, to) zeroed). */
  jump = 0;
  readonly zeros: [number, number][] = [];
  /** Screen taps (null: none): their own random stream, so a room without them is the room it always was; the next tap's onset (input frame), and where its noise is read from. */
  readonly screenTaps: ScreenTaps | null;
  readonly tapRand: () => number;
  nextTap = Infinity;
  tapNoise = 0;

  constructor(o: RoomSide, seed: number, endpoint: RoomEndpoint) {
    this.sr = o.sampleRate ?? 48000;
    this.rate = this.sr * (1 + (o.ppm ?? 0) * 1e-6);
    const r = mulberry(seed);
    this.rand = mulberry(seed ^ 0x5bd1e995);
    this.t0 = (o.startMs ?? 200 * r()) / 1000;
    this.outLat = (o.outLatencyMs ?? 30) / 1000;
    this.inLat = (o.inLatencyMs ?? 45) / 1000;
    if (this.outLat + this.inLat < 0.008)
      throw new RangeError(
        "a phone's output plus input latency must be at least 8 ms",
      );
    this.endpoint = endpoint;
    this.noise = o.noise ?? 1e-5;
    const sp = o.speaker === undefined ? DEFAULT_SPEAKER : o.speaker;
    this.speaker = sp ? new Speaker(sp) : null;
    this.outGain = Math.pow(10, (o.outputDb ?? 0) / 20);
    if (o.game && o.game.length > 0) {
      this.jam = o.game;
      this.jamGain = 1;
    } else {
      this.jam =
        o.jammerDb === undefined || o.jammerDb === null
          ? null
          : gameLoop(this.sr, o.guard ?? "high");
      this.jamGain =
        o.jammerDb === undefined || o.jammerDb === null
          ? 0
          : Math.pow(10, o.jammerDb / 20);
    }
    this.jamPos = Math.floor(r() * (this.jam?.length ?? 1));
    this.lp = o.lowpassHz
      ? [new Biquad(this.sr, o.lowpassHz), new Biquad(this.sr, o.lowpassHz)]
      : null;
    this.screenTaps =
      o.screenTaps && o.screenTaps.perSecond > 0 ? o.screenTaps : null;
    this.tapRand = mulberry(seed ^ 0x7a9b3c1d);
    if (this.screenTaps) {
      this.nextTap = this.tapAfter(0);
      this.tapNoise = Math.floor(this.tapRand() * NOISE);
    }
  }

  /** The onset of the tap after frame f (an exponential wait). */
  tapAfter(f: number): number {
    return (
      f +
      Math.max(
        1,
        Math.round(
          (-Math.log(1 - this.tapRand()) / this.screenTaps!.perSecond) *
            this.sr,
        ),
      )
    );
  }

  /** True time of frame n. */
  time(n: number): number {
    return this.t0 + n / this.rate;
  }

  /** The speaker for frames [f, f + n), n ≤ 128: the endpoint's output (or silence) plus the game, through the nonlinearity. */
  speak(out: Float32Array | null, f: number, n: number): void {
    const blk = this.blk;
    for (let i = 0; i < n; i++) blk[i] = out ? out[i]! : 0;
    const jam = this.jam;
    if (jam) {
      for (let i = 0; i < n; i++) {
        blk[i] = blk[i]! + this.jamGain * jam[this.jamPos]!;
        this.jamPos = this.jamPos + 1 === jam.length ? 0 : this.jamPos + 1;
      }
    }
    if (this.speaker) this.speaker.run(blk, 0, n);
    if (this.outGain !== 1)
      for (let i = 0; i < n; i++) blk[i] = blk[i]! * this.outGain;
    const spk = this.spk;
    const w = f & MASK;
    for (let i = 0; i < n; i++) {
      const j = (w + i) & MASK;
      spk[j] = blk[i]!;
      spk[j + RING] = blk[i]!;
    }
    // the peer path's IR, applied at the source
    const acc = this.acc;
    acc.fill(0, 0, n);
    const { d, g } = this.peer;
    for (let k = 0; k < d.length; k++) {
      const base = (f - d[k]!) & MASK;
      const gk = g[k]!;
      for (let i = 0; i < n; i++) acc[i] = acc[i]! + gk * spk[base + i]!;
    }
    const far = this.far;
    const tail = this.tail;
    const fdn = this.fdn;
    const pre = (f - this.predelay) & MASK;
    for (let i = 0; i < n; i++) {
      const j = (w + i) & MASK;
      const v = fdn ? fdn.run(spk[pre + i]!) : 0;
      tail[j] = v;
      tail[j + RING] = v;
      far[j] = acc[i]! + v;
      far[j + RING] = acc[i]! + v;
    }
  }

  /** Add the screen taps that sound during frames [f, f + 128) to the microphone block. */
  addScreenTaps(f: number, noise: Float32Array): void {
    const amp = Math.pow(10, this.screenTaps!.db / 20);
    const len = Math.round((TAP_MS / 1000) * this.sr);
    const tau = (TAP_TAU_MS / 1000) * this.sr;
    // this.nextTap is the onset of the tap sounding now, or of the next one
    while (this.nextTap < f + BLOCK) {
      const onset = this.nextTap;
      const to = Math.min(f + BLOCK, onset + len);
      for (let n = Math.max(f, onset); n < to; n++) {
        const k = n - onset;
        this.mic[n - f] =
          this.mic[n - f]! +
          amp * Math.exp(-k / tau) * noise[(this.tapNoise + k) % NOISE]!;
      }
      if (onset + len > f + BLOCK) break;
      // the next, after this one has died away (a finger doesn't tap twice in 3 ms)
      this.nextTap = this.tapAfter(onset + len);
      this.tapNoise = Math.floor(this.tapRand() * NOISE);
    }
  }
}
