import type { Bus } from "./bus.js";

/* One-shot synthesised sounds. Each schedules its own nodes and lets them
   end; nothing here holds state. */

const SILENT = 0.0001;

function envelope(
  gain: AudioParam,
  start: number,
  peak: number,
  attack: number,
  end: number,
): void {
  gain.setValueAtTime(SILENT, start);
  gain.exponentialRampToValueAtTime(peak, start + attack);
  gain.exponentialRampToValueAtTime(SILENT, end);
}

export function tone(
  bus: Bus,
  freq: number,
  start: number,
  duration: number,
  peak: number,
  type: OscillatorType = "sine",
  reverbSend = 0.6,
): void {
  const { ctx } = bus;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  envelope(gain.gain, start, peak, 0.008, start + duration);
  osc.connect(gain);
  gain.connect(bus.sfx);
  if (reverbSend) {
    const send = ctx.createGain();
    send.gain.value = reverbSend;
    gain.connect(send);
    send.connect(bus.reverb);
  }
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

/* A struck bell: the fundamental and three inharmonic partials. */
export function bell(bus: Bus, freq: number, delay = 0, volume = 1): void {
  const start = bus.ctx.currentTime + delay;
  tone(bus, freq, start, 1.8, 0.16 * volume);
  tone(bus, freq * 2.0, start, 0.9, 0.05 * volume);
  tone(bus, freq * 3.01, start, 0.5, 0.025 * volume);
  tone(bus, freq * 4.2, start, 0.25, 0.012 * volume);
}

/* A dull thump with a click on top. */
export function thud(bus: Bus): void {
  const { ctx } = bus;
  const start = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.setValueAtTime(190, start);
  osc.frequency.exponentialRampToValueAtTime(95, start + 0.12);
  envelope(gain.gain, start, 0.22, 0.006, start + 0.18);
  osc.connect(gain);
  gain.connect(bus.sfx);
  osc.start(start);
  osc.stop(start + 0.22);

  const click = ctx.createBufferSource();
  click.buffer = bus.noise;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1400;
  band.Q.value = 1.2;
  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(0.18, start);
  clickGain.gain.exponentialRampToValueAtTime(SILENT, start + 0.05);
  click.connect(band);
  band.connect(clickGain);
  clickGain.connect(bus.sfx);
  click.start(start, Math.random());
  click.stop(start + 0.08);
}

/* Filtered noise that sweeps up and falls away. */
export function whoosh(bus: Bus, duration: number, volume: number): void {
  const { ctx } = bus;
  const start = ctx.currentTime;
  const source = ctx.createBufferSource();
  source.buffer = bus.noise;
  source.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.8;
  band.frequency.setValueAtTime(260, start);
  band.frequency.exponentialRampToValueAtTime(1800, start + duration * 0.6);
  band.frequency.exponentialRampToValueAtTime(500, start + duration);
  const gain = ctx.createGain();
  envelope(gain.gain, start, volume, duration * 0.4, start + duration);
  source.connect(band);
  band.connect(gain);
  gain.connect(bus.sfx);
  source.start(start);
  source.stop(start + duration + 0.1);
}

/* Two to five quick notes, all rising or all falling, panned at random. */
export function chirp(bus: Bus): void {
  const { ctx } = bus;
  if (ctx.state !== "running") return;
  const first = ctx.currentTime + 0.02;
  const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (panner) {
    panner.pan.value = Math.random() * 1.6 - 0.8;
    panner.connect(bus.amb);
  }
  const out = panner ?? bus.amb;
  const base = 2600 + Math.random() * 1600;
  const notes = 2 + Math.floor(Math.random() * 4);
  const rising = Math.random() < 0.5;
  for (let i = 0; i < notes; i++) {
    const start = first + i * (0.11 + Math.random() * 0.06);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(base * (rising ? 1 : 1.25), start);
    osc.frequency.exponentialRampToValueAtTime(
      base * (rising ? 1.35 : 0.8),
      start + 0.07,
    );
    envelope(gain.gain, start, 0.05, 0.012, start + 0.09);
    osc.connect(gain);
    gain.connect(out);
    gain.connect(bus.reverb);
    osc.start(start);
    osc.stop(start + 0.12);
  }
}

/* Two soft falling hoots. */
export function hoot(bus: Bus): void {
  const { ctx } = bus;
  for (const [delay, freq] of [
    [0.3, 392],
    [0.62, 370],
  ] as const) {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const lowpass = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq * 1.04, start);
    osc.frequency.exponentialRampToValueAtTime(freq, start + 0.25);
    lowpass.type = "lowpass";
    lowpass.frequency.value = 900;
    envelope(gain.gain, start, 0.13, 0.06, start + 0.38);
    osc.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(bus.sfx);
    gain.connect(bus.reverb);
    osc.start(start);
    osc.stop(start + 0.42);
  }
}

/* Five quick clicks of high filtered noise. */
export function scamper(bus: Bus): void {
  const { ctx } = bus;
  for (let i = 0; i < 5; i++) {
    const start = ctx.currentTime + 0.3 + i * 0.07;
    const source = ctx.createBufferSource();
    source.buffer = bus.noise;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 3200 + Math.random() * 900;
    band.Q.value = 6;
    const gain = ctx.createGain();
    envelope(gain.gain, start, 0.5, 0.006, start + 0.045);
    source.connect(band);
    band.connect(gain);
    gain.connect(bus.sfx);
    source.start(start, Math.random());
    source.stop(start + 0.06);
  }
}
