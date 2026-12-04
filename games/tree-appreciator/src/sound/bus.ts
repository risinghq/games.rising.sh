/* The audio graph every sound plugs into: a compressed master, a sound-effect
   bus, an ambience bus, a shared reverb and a pink-ish noise buffer. */
export interface Bus {
  ctx: AudioContext;
  master: GainNode;
  sfx: GainNode;
  amb: GainNode;
  reverb: ConvolverNode;
  noise: AudioBuffer;
}

export const MASTER_GAIN = 0.9;

export function createBus(muted: boolean): Bus | null {
  let ctx: AudioContext;
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    ctx = new Ctor();
  } catch {
    return null;
  }
  const master = ctx.createGain();
  master.gain.value = muted ? 0 : MASTER_GAIN;
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -16;
  compressor.ratio.value = 3;
  master.connect(compressor);
  compressor.connect(ctx.destination);

  const sfx = ctx.createGain();
  sfx.gain.value = 0.55;
  sfx.connect(master);
  const amb = ctx.createGain();
  amb.gain.value = 0;
  amb.connect(master);

  const reverb = ctx.createConvolver();
  reverb.buffer = reverbImpulse(ctx);
  const reverbGain = ctx.createGain();
  reverbGain.gain.value = 0.35;
  reverb.connect(reverbGain);
  reverbGain.connect(master);

  return { ctx, master, sfx, amb, reverb, noise: noiseBuffer(ctx) };
}

function reverbImpulse(ctx: AudioContext): AudioBuffer {
  const length = ctx.sampleRate * 2.6;
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++)
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.8);
  }
  return impulse;
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let smoothed = 0;
  for (let i = 0; i < data.length; i++) {
    smoothed = 0.985 * smoothed + 0.15 * (Math.random() * 2 - 1);
    data[i] = smoothed * 0.9;
  }
  return buffer;
}
