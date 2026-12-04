import type { Bus } from "./bus.js";

/* Two endless layers under everything else: wind, and night crickets. Each
   returns the gain the scene mood turns up or down. */

export function startWind(bus: Bus): GainNode {
  const { ctx } = bus;
  const source = ctx.createBufferSource();
  source.buffer = bus.noise;
  source.loop = true;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 520;
  lowpass.Q.value = 0.6;
  const level = ctx.createGain();
  level.gain.value = 0.22;
  slowWobble(ctx, 0.07, 260, lowpass.frequency);
  slowWobble(ctx, 0.11, 0.09, level.gain);
  source.connect(lowpass);
  lowpass.connect(level);
  level.connect(bus.amb);
  source.start();
  return level;
}

export function startCrickets(bus: Bus): GainNode {
  const { ctx } = bus;
  const tone = ctx.createOscillator();
  tone.frequency.value = 4400;
  const chirps = ctx.createGain();
  chirps.gain.value = 0;
  slowWobble(ctx, 38, 0.5, chirps.gain);
  slowWobble(ctx, 1.9, 0.5, chirps.gain);
  const level = ctx.createGain();
  level.gain.value = 0;
  tone.connect(chirps);
  chirps.connect(level);
  level.connect(bus.amb);
  tone.start();
  return level;
}

function slowWobble(
  ctx: AudioContext,
  hertz: number,
  depth: number,
  target: AudioParam,
): void {
  const lfo = ctx.createOscillator();
  lfo.frequency.value = hertz;
  const amount = ctx.createGain();
  amount.gain.value = depth;
  lfo.connect(amount);
  amount.connect(target);
  lfo.start();
}
