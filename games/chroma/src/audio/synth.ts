import Phaser from "phaser";
import { stream } from "../run";
import { freq } from "./score";

// The Web Audio graph and the voices drawn on it. The music and most effects
// are synthesized on Phaser's AudioContext; only the two impacts are samples.

export const SAMPLES = ["splat", "plank"] as const;

export const MUSIC_LEVEL = 0.4;
export const SFX_LEVEL = 0.9;

export type Bus = "music" | "sfx";

interface Graph {
  ctx: AudioContext;
  music: GainNode;
  sfx: GainNode;
  noise: AudioBuffer;
  samples: Map<string, AudioBuffer>;
}

let graph: Graph | null = null;
// Noise and pitch jitter; reseeded when the audio starts.
let rand = stream(0, "audio");

export function reseed(seed: number): void {
  rand = stream(seed, "audio");
}

export const random = () => rand();

/** Builds the graph once; false when it already exists or WebAudio is missing. */
export function openGraph(
  scene: Phaser.Scene,
  music: boolean,
  sfx: boolean,
): boolean {
  if (graph || !(scene.sound instanceof Phaser.Sound.WebAudioSoundManager))
    return false;
  const ctx = scene.sound.context;

  const master = ctx.createDynamicsCompressor();
  master.connect(ctx.destination);
  const musicBus = ctx.createGain();
  musicBus.gain.value = music ? MUSIC_LEVEL : 0;
  musicBus.connect(master);
  // A short echo gives the music box a room to play in.
  const echo = ctx.createDelay(1);
  echo.delayTime.value = 0.28;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.28;
  const wet = ctx.createGain();
  wet.gain.value = 0.25;
  musicBus.connect(echo).connect(feedback).connect(echo);
  echo.connect(wet).connect(master);
  const sfxBus = ctx.createGain();
  sfxBus.gain.value = sfx ? SFX_LEVEL : 0;
  sfxBus.connect(master);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = rand() * 2 - 1;

  const samples = new Map<string, AudioBuffer>();
  for (const key of SAMPLES) {
    const buffer: unknown = scene.cache.audio.get(key);
    if (buffer instanceof AudioBuffer) samples.set(key, buffer);
  }
  graph = { ctx, music: musicBus, sfx: sfxBus, noise, samples };
  return true;
}

/** The audio clock, or null while the graph is missing or suspended (hidden
 * tab, no gesture yet). */
export function runningClock(): number | null {
  if (!graph || graph.ctx.state !== "running") return null;
  return graph.ctx.currentTime;
}

export function fadeBus(bus: Bus, level: number, seconds: number): void {
  if (graph)
    graph[bus].gain.setTargetAtTime(level, graph.ctx.currentTime, seconds);
}

export function voice(
  t: number,
  hz: number,
  type: OscillatorType,
  peak: number,
  attack: number,
  decay: number,
  bus: Bus,
  lowpass?: number,
  glideTo?: number,
) {
  if (!graph) return;
  const { ctx } = graph;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, t);
  if (glideTo)
    osc.frequency.exponentialRampToValueAtTime(glideTo, t + attack + decay);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(peak, t + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  let out: AudioNode = osc.connect(env);
  if (lowpass) {
    const filter = ctx.createBiquadFilter();
    filter.frequency.value = lowpass;
    out = out.connect(filter);
  }
  out.connect(graph[bus]);
  osc.start(t);
  osc.stop(t + attack + decay + 0.05);
}

// A plucked comb: the fundamental and a slightly detuned octave that dies first.
export function musicBox(
  t: number,
  midi: number,
  length: number,
  bus: Bus,
  peak: number,
) {
  const decay = Math.min(1.6, length + 0.5);
  voice(t, freq(midi), "sine", peak, 0.004, decay, bus);
  voice(t, freq(midi) * 2.005, "sine", peak * 0.3, 0.002, decay * 0.4, bus);
}

export function hiss(
  t: number,
  length: number,
  type: BiquadFilterType,
  hz: number,
  peak: number,
  bus: Bus,
) {
  if (!graph) return;
  const { ctx } = graph;
  const src = ctx.createBufferSource();
  src.buffer = graph.noise;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = hz;
  const env = ctx.createGain();
  env.gain.setValueAtTime(peak, t);
  env.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(filter).connect(env).connect(graph[bus]);
  src.start(t, rand() * 0.5, length + 0.02);
}

export function sample(
  key: (typeof SAMPLES)[number],
  gain: number,
  rate: number,
) {
  const buffer = graph?.samples.get(key);
  if (!graph || !buffer) return;
  const src = graph.ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const env = graph.ctx.createGain();
  env.gain.value = gain;
  src.connect(env).connect(graph.sfx);
  src.start();
}
