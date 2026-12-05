import { Ambience } from "../ambience";
import { LAYERS, MUSIC, type Flavour, type MusicLayer } from "../../core/score";

export interface MusicEngine {
  ctx: BaseAudioContext;
  /** Where the music mix goes (the music bus). */
  out: AudioNode;
  /** Shared white-noise buffer (≥ 2 s). */
  noise: AudioBuffer;
}

export interface Graph {
  /** Start/stop fade. */
  fade: GainNode;
  /** Pause muffle. */
  muffle: BiquadFilterNode;
  /** Layers' sum, dipped under stingers. */
  bed: GainNode;
  level: Record<MusicLayer, GainNode>;
  gate: Record<MusicLayer, GainNode>;
  padFilter: BiquadFilterNode;
  padArtic: GainNode;
  bassFilter: BiquadFilterNode;
  bassShaper: WaveShaperNode;
  arpFilter: BiquadFilterNode;
  hatFilter: BiquadFilterNode;
  snareFilter: BiquadFilterNode;
  crashFilter: BiquadFilterNode;
  takFilter: BiquadFilterNode;
  sting: GainNode;
  reverbSend: GainNode;
  reverb: ConvolverNode;
  delaySend: GainNode;
  delay: DelayNode;
  ambience: Ambience;
}

/** The persistent node graph. `dry` leaves the reverb send unconnected. */
export function buildGraph(e: MusicEngine, dry: boolean): Graph {
  const c = e.ctx;
  const gain = (v: number, to?: AudioNode) => {
    const n = c.createGain();
    n.gain.value = v;
    if (to) n.connect(to);
    return n;
  };
  const filter = (
    type: BiquadFilterType,
    f: number,
    q: number,
    to?: AudioNode,
  ) => {
    const n = c.createBiquadFilter();
    n.type = type;
    n.frequency.value = f;
    n.Q.value = q;
    if (to) n.connect(to);
    return n;
  };
  const fade = gain(0, e.out);
  const muffle = filter("lowpass", 18000, 0.7, fade);
  const mix = gain(1, muffle);
  const bed = gain(1, mix);
  const sting = gain(1, mix);

  // space: a short generated reverb and a dotted-8th echo
  const reverb = c.createConvolver();
  reverb.buffer = impulse(c, 2.2);
  const reverbSend = gain(1);
  reverb.connect(gain(0.32, mix));
  if (!dry) reverbSend.connect(reverb);
  sting.connect(gain(0.35, reverbSend));
  const delay = c.createDelay(1.5);
  delay.delayTime.value = echoSeconds();
  const delaySend = gain(1);
  const fb = gain(0.3);
  const fbTone = filter("lowpass", 2600, 0.5);
  delaySend.connect(delay);
  delay.connect(fbTone).connect(fb).connect(delay);
  fbTone.connect(gain(0.45, mix));

  const level = {} as Record<MusicLayer, GainNode>;
  const gate = {} as Record<MusicLayer, GainNode>;
  for (const l of LAYERS) {
    gate[l] = gain(l === "pad" ? 1 : 0, bed);
    level[l] = gain(0);
    level[l].connect(gate[l]);
  }
  gate.pad.connect(gain(0.45, reverbSend));
  gate.bell.connect(gain(0.5, reverbSend));
  gate.bell.connect(gain(0.35, delaySend));
  gate.arp.connect(gain(0.3, reverbSend));
  gate.arp.connect(gain(0.4, delaySend));
  gate.drums.connect(gain(0.08, reverbSend));

  const padArtic = gain(1, level.pad);
  const padFilter = filter("lowpass", 900, 0.7, padArtic);
  const bassShaper = c.createWaveShaper();
  bassShaper.connect(level.bass);
  const bassFilter = filter("lowpass", 380, 2, bassShaper);
  const arpFilter = filter("lowpass", 2200, 1.5, level.arp);
  const hatFilter = filter("highpass", 7000, 0.7, level.drums);
  const snareFilter = filter("bandpass", 1700, 0.55, level.drums);
  const crashFilter = filter("highpass", 4200, 0.5, level.drums);
  const takFilter = filter("bandpass", 2600, 2.5, level.drums);
  const ambience = new Ambience(c, gain(1, muffle));
  return {
    fade,
    muffle,
    bed,
    level,
    gate,
    padFilter,
    padArtic,
    bassFilter,
    bassShaper,
    arpFilter,
    hatFilter,
    snareFilter,
    crashFilter,
    takFilter,
    sting,
    reverbSend,
    reverb,
    delaySend,
    delay,
    ambience,
  };
}

/** The echo is a dotted eighth at the battle tempo. */
function echoSeconds(): number {
  return (60 / MUSIC.battleBpm) * 0.75;
}

/** Biome timbre settings on the persistent filters, shaper and echo. */
export function tuneGraph(g: Graph, f: Flavour, at: number): void {
  g.padFilter.frequency.setTargetAtTime(f.pad.cutoff, at, 0.3);
  g.padFilter.Q.setValueAtTime(f.pad.q, at);
  g.bassFilter.frequency.setValueAtTime(f.bass.cutoff, at);
  g.bassShaper.curve = f.bass.drive > 0 ? driveCurve(f.bass.drive) : null;
  g.delay.delayTime.setValueAtTime(echoSeconds(), at);
}

/** A stereo reverb impulse: decaying, gently darkening noise. */
function impulse(c: BaseAudioContext, seconds: number): AudioBuffer {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const k = i / len;
      // one-pole lowpass that closes as the tail decays
      const a = 0.65 - 0.5 * k;
      lp = lp + a * (Math.random() * 2 - 1 - lp);
      d[i] = lp * Math.pow(1 - k, 3.2);
    }
  }
  return buf;
}

/** Soft-clip curve for the volcanic bass. */
function driveCurve(drive: number): Float32Array<ArrayBuffer> {
  const n = 1024;
  const k = 1 + drive * 9;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(k * x) / Math.tanh(k);
  }
  return curve;
}
