/**
 * The parts of a WebAudio graph every game builds the same way: the context
 * (with Safari's prefix), a compressed master, a white-noise buffer, and the
 * resume that browsers want after a gesture.
 */

type ContextClass = typeof AudioContext;

/** The AudioContext constructor, or undefined where WebAudio is missing. */
function contextClass(): ContextClass | undefined {
  const g = globalThis as { webkitAudioContext?: ContextClass };
  return globalThis.AudioContext ?? g.webkitAudioContext;
}

/** A new context, or null where WebAudio is missing or refuses to start. */
export function openAudioContext(
  options?: AudioContextOptions,
): AudioContext | null {
  const Context = contextClass();
  if (!Context) return null;
  try {
    return new Context(options);
  } catch {
    return null;
  }
}

/** Starts a context a browser left suspended; a running one is left alone. */
export function wakeAudioContext(ctx: AudioContext): void {
  if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
}

export interface MasterOptions {
  /** Master gain; 0 is silent. */
  gain: number;
  /** Compressor threshold in dB. Defaults to the browser's -24. */
  threshold?: number;
  /** Compressor ratio. Defaults to the browser's 12. */
  ratio?: number;
}

/**
 * A master gain into a compressor into the speakers. Connect every sound to
 * the returned gain; mute and volume are its `gain.value`.
 */
export function createMaster(
  ctx: AudioContext,
  { gain, threshold, ratio }: MasterOptions,
): GainNode {
  const master = ctx.createGain();
  master.gain.value = gain;
  const compressor = ctx.createDynamicsCompressor();
  if (threshold !== undefined) compressor.threshold.value = threshold;
  if (ratio !== undefined) compressor.ratio.value = ratio;
  master.connect(compressor);
  compressor.connect(ctx.destination);
  return master;
}

/**
 * A mono buffer of white noise, for hisses, wind and percussion. `random`
 * defaults to Math.random: sound never feeds a simulation.
 */
export function createWhiteNoise(
  ctx: AudioContext,
  seconds: number,
  random: () => number = Math.random,
): AudioBuffer {
  const buffer = ctx.createBuffer(
    1,
    Math.round(ctx.sampleRate * seconds),
    ctx.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = random() * 2 - 1;
  return buffer;
}
