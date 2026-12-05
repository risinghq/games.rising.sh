import type { SfxName } from "./names";

export type Recipe = (
  ctx: AudioContext,
  out: AudioNode,
  t: number,
  noise: AudioBuffer,
  pitch: number,
) => number;

function noiseBurst(
  ctx: AudioContext,
  out: AudioNode,
  t: number,
  noise: AudioBuffer,
  dur: number,
  filter: BiquadFilterType,
  freq: number,
  gain: number,
  freqEnd?: number,
): void {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t);
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.4, dur + 0.05);
}

function tone(
  ctx: AudioContext,
  out: AudioNode,
  t: number,
  type: OscillatorType,
  f0: number,
  f1: number,
  dur: number,
  gain: number,
  delay = 0,
): void {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t + delay);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + delay + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t + delay);
  g.gain.exponentialRampToValueAtTime(gain, t + delay + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
  o.connect(g).connect(out);
  o.start(t + delay);
  o.stop(t + delay + dur + 0.02);
}

export const RECIPES: Record<SfxName, Recipe> = {
  // a Trooper volley: a ragged crackle of light rifle shots
  rifle: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.03, "bandpass", 2800, 0.3);
    noiseBurst(c, o, t + 0.045, n, 0.025, "bandpass", 3300, 0.22);
    noiseBurst(c, o, t + 0.1, n, 0.03, "bandpass", 2500, 0.18);
    return 0.14;
  },
  // the rail rifle: a hard crack and a falling electric zing
  snipe: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.05, "highpass", 3000, 0.6);
    tone(c, o, t, "sine", 3400, 900, 0.2, 0.09);
    tone(c, o, t, "sawtooth", 150, 60, 0.12, 0.16);
    return 0.22;
  },
  // a Mastodon grinding robots under its tracks: crunch and scrape
  crush: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.18, "lowpass", 900, 0.6, 200);
    noiseBurst(c, o, t + 0.03, n, 0.08, "bandpass", 2400, 0.3);
    tone(c, o, t, "square", 220, 90, 0.1, 0.05);
    return 0.2;
  },
  // a robot hits the ground
  clank: (c, o, t, n) => {
    tone(c, o, t, "triangle", 900, 640, 0.08, 0.08);
    noiseBurst(c, o, t, n, 0.04, "highpass", 3000, 0.16);
    return 0.1;
  },
  // a dropship's lift fans gusting as squads drop or climb aboard
  thrust: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.35, "bandpass", 400, 0.35, 1400);
    tone(c, o, t, "sine", 120, 80, 0.3, 0.14);
    return 0.38;
  },
  cannon: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.12, "lowpass", 2200, 0.5, 300);
    tone(c, o, t, "sine", 160, 50, 0.12, 0.5);
    return 0.15;
  },
  heavy: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.3, "lowpass", 1400, 0.8, 120);
    tone(c, o, t, "sine", 110, 32, 0.3, 0.9);
    return 0.32;
  },
  mg: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.04, "highpass", 1800, 0.35);
    noiseBurst(c, o, t + 0.06, n, 0.04, "highpass", 1800, 0.3);
    return 0.12;
  },
  flak: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.06, "bandpass", 1300, 0.6);
    noiseBurst(c, o, t + 0.08, n, 0.06, "bandpass", 1100, 0.5);
    return 0.16;
  },
  rocket: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.28, "bandpass", 600, 0.45, 2400);
    return 0.3;
  },
  missile: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.4, "bandpass", 500, 0.4, 3000);
    tone(c, o, t, "triangle", 900, 1500, 0.2, 0.05);
    return 0.42;
  },
  laser: (c, o, t) => {
    tone(c, o, t, "sawtooth", 1400, 180, 0.16, 0.12);
    tone(c, o, t, "sine", 2200, 600, 0.12, 0.12);
    return 0.18;
  },
  shell: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.25, "lowpass", 900, 0.8, 80);
    tone(c, o, t, "sine", 90, 40, 0.25, 0.8);
    return 0.28;
  },
  bomb: (c, o, t) => {
    tone(c, o, t, "sine", 1100, 350, 0.35, 0.08);
    return 0.36;
  },
  explosion: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.6, "lowpass", 1600, 0.9, 90);
    tone(c, o, t, "sine", 90, 28, 0.45, 0.8);
    return 0.62;
  },
  bigExplosion: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 1.4, "lowpass", 1200, 1, 50);
    noiseBurst(c, o, t + 0.12, n, 1.0, "lowpass", 700, 0.7, 60);
    tone(c, o, t, "sine", 70, 22, 1.1, 1);
    return 1.45;
  },
  build: (c, o, t) => {
    tone(c, o, t, "triangle", 520, 520, 0.12, 0.25);
    tone(c, o, t, "triangle", 780, 780, 0.18, 0.25, 0.1);
    return 0.3;
  },
  ready: (c, o, t) => {
    tone(c, o, t, "sine", 660, 660, 0.1, 0.22);
    tone(c, o, t, "sine", 990, 990, 0.16, 0.22, 0.09);
    return 0.28;
  },
  click: (c, o, t) => {
    tone(c, o, t, "square", 1800, 900, 0.03, 0.06);
    return 0.05;
  },
  alert: (c, o, t) => {
    tone(c, o, t, "square", 880, 880, 0.12, 0.12);
    tone(c, o, t, "square", 660, 660, 0.12, 0.12, 0.16);
    tone(c, o, t, "square", 880, 880, 0.12, 0.12, 0.32);
    return 0.46;
  },
  heal: (c, o, t) => {
    tone(c, o, t, "sine", 700, 1100, 0.25, 0.05);
    return 0.26;
  },
  rank: (c, o, t) => {
    tone(c, o, t, "triangle", 660, 660, 0.1, 0.2);
    tone(c, o, t, "triangle", 880, 880, 0.1, 0.2, 0.08);
    tone(c, o, t, "triangle", 1320, 1320, 0.2, 0.2, 0.16);
    return 0.38;
  },
  sell: (c, o, t) => {
    tone(c, o, t, "triangle", 900, 450, 0.2, 0.2);
    return 0.22;
  },
  victory: (c, o, t) => {
    [523, 659, 784, 1046].forEach((f, i) =>
      tone(c, o, t, "triangle", f, f, 0.35, 0.25, i * 0.14),
    );
    return 1;
  },
  defeat: (c, o, t) => {
    [392, 330, 262, 196].forEach((f, i) =>
      tone(c, o, t, "triangle", f, f * 0.98, 0.4, 0.25, i * 0.2),
    );
    return 1.2;
  },
  // an enemy died where you can see it: a bright two-note "ting" over a metal crunch
  kill: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.06, "highpass", 2600, 0.25);
    tone(c, o, t, "sine", 1600, 1580, 0.09, 0.17);
    tone(c, o, t, "sine", 2400, 2380, 0.13, 0.15, 0.04);
    return 0.2;
  },
  // one of yours died: a low power-down whine
  lost: (c, o, t) => {
    const osc = c.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.35);
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.24, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    osc.connect(f).connect(g).connect(o);
    osc.start(t);
    osc.stop(t + 0.38);
    tone(c, o, t, "sine", 210, 45, 0.34, 0.2);
    return 0.4;
  },
  // scrap delivered: a coin blip whose pitch climbs on a delivery streak
  coin: (c, o, t, _n, p) => {
    tone(c, o, t, "triangle", 1320 * p, 1320 * p, 0.06, 0.1);
    tone(c, o, t, "triangle", 1760 * p, 1760 * p, 0.14, 0.1, 0.04);
    tone(c, o, t, "sine", 3520 * p, 3520 * p, 0.08, 0.025, 0.04);
    return 0.2;
  },
  // enemies approaching your base: two rising siren whoops (unlike the beeping "alert" for damage)
  inbound: (c, o, t) => {
    for (let i = 0; i < 2; i++) {
      tone(c, o, t, "sawtooth", 440, 990, 0.24, 0.06, i * 0.28);
      tone(c, o, t, "triangle", 440, 990, 0.24, 0.14, i * 0.28);
    }
    return 0.56;
  },
  // that can't go there: a short low buzz (placement refused)
  deny: (c, o, t) => {
    tone(c, o, t, "square", 140, 132, 0.12, 0.11);
    tone(c, o, t, "square", 147, 140, 0.12, 0.05);
    return 0.14;
  },
  // squad saved: two quick rising chirps
  squad: (c, o, t) => {
    tone(c, o, t, "triangle", 880, 1320, 0.07, 0.16);
    tone(c, o, t, "triangle", 1320, 1980, 0.09, 0.14, 0.07);
    return 0.18;
  },
  // ---- commander calldowns (powers) ----
  // air-raid wail: two detuned saws sweeping up and down, softened
  siren: (c, o, t) => {
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 1700;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.12);
    g.gain.setValueAtTime(0.11, t + 1.75);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
    f.connect(g).connect(o);
    for (const detune of [0, 7]) {
      const osc = c.createOscillator();
      osc.type = "sawtooth";
      osc.detune.value = detune * 10;
      osc.frequency.setValueAtTime(430, t);
      osc.frequency.linearRampToValueAtTime(880, t + 0.55);
      osc.frequency.linearRampToValueAtTime(470, t + 1.05);
      osc.frequency.linearRampToValueAtTime(880, t + 1.6);
      osc.frequency.linearRampToValueAtTime(520, t + 2.1);
      osc.connect(f);
      osc.start(t);
      osc.stop(t + 2.15);
    }
    return 2.15;
  },
  // electric discharge: falling zap, crackle and a low thump
  emp: (c, o, t, n) => {
    tone(c, o, t, "square", 2600, 70, 0.38, 0.12);
    tone(c, o, t, "sawtooth", 1300, 40, 0.3, 0.08, 0.03);
    noiseBurst(c, o, t, n, 0.45, "highpass", 3200, 0.45);
    noiseBurst(c, o, t + 0.12, n, 0.3, "bandpass", 5200, 0.25);
    tone(c, o, t, "sine", 130, 38, 0.45, 0.7);
    return 0.55;
  },
  // pod touchdown: heavy thud, metal clang, dust hiss
  pod: (c, o, t, n) => {
    tone(c, o, t, "sine", 95, 30, 0.42, 1);
    noiseBurst(c, o, t, n, 0.5, "lowpass", 1400, 0.7, 120);
    tone(c, o, t + 0.05, "triangle", 620, 590, 0.35, 0.12);
    tone(c, o, t + 0.05, "triangle", 931, 900, 0.3, 0.06);
    noiseBurst(c, o, t + 0.1, n, 0.6, "bandpass", 2400, 0.18, 600);
    return 0.75;
  },
  // orbital strike: a crack, then a long rolling boom
  hammer: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.18, "highpass", 2500, 0.9);
    noiseBurst(c, o, t, n, 1.8, "lowpass", 1500, 1, 40);
    noiseBurst(c, o, t + 0.2, n, 1.4, "lowpass", 600, 0.8, 50);
    tone(c, o, t, "sine", 70, 18, 1.6, 1);
    tone(c, o, t + 0.05, "sine", 48, 16, 1.4, 0.8);
    return 1.85;
  },
  // Sky Hammer telegraph: a rising charge-up hum with a tremble
  charge: (c, o, t) => {
    const osc = c.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(70, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 2.8);
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(2400, t + 2.8);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 2.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.95);
    const lfo = c.createOscillator();
    lfo.frequency.setValueAtTime(6, t);
    lfo.frequency.linearRampToValueAtTime(22, t + 2.8);
    const depth = c.createGain();
    depth.gain.value = 0.05;
    lfo.connect(depth).connect(g.gain);
    osc.connect(f).connect(g).connect(o);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 3);
    lfo.stop(t + 3);
    return 3;
  },
  // your calldown is away: a radio chirp
  uplink: (c, o, t) => {
    tone(c, o, t, "square", 1180, 1180, 0.05, 0.07);
    tone(c, o, t, "square", 1580, 1580, 0.07, 0.07, 0.07);
    tone(c, o, t, "sine", 2360, 2600, 0.12, 0.06, 0.14);
    return 0.28;
  },
  // ---- map objectives ----
  // Uplink taken: a bright rising data-burst arpeggio over a soft swell
  capture: (c, o, t) => {
    [587, 880, 1175, 1760].forEach((f, i) =>
      tone(c, o, t, "square", f, f, 0.07, 0.06, i * 0.06),
    );
    tone(c, o, t, "triangle", 440, 880, 0.5, 0.12);
    tone(c, o, t + 0.24, "sine", 1760, 1760, 0.35, 0.08);
    return 0.62;
  },
  // Uplink lost: the signal dies, a falling, crackling two-tone
  uplinkLost: (c, o, t, n) => {
    tone(c, o, t, "square", 988, 494, 0.32, 0.07);
    tone(c, o, t + 0.18, "square", 740, 247, 0.4, 0.07);
    noiseBurst(c, o, t + 0.1, n, 0.45, "bandpass", 2600, 0.12, 700);
    return 0.62;
  },
  // supply drop inbound: a transport's engine drone sweeping overhead, then a radio chirp
  drop: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 1.6, "bandpass", 260, 0.35, 900);
    const osc = c.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.linearRampToValueAtTime(118, t + 0.8);
    osc.frequency.linearRampToValueAtTime(84, t + 1.6);
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 520;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    osc.connect(f).connect(g).connect(o);
    osc.start(t);
    osc.stop(t + 1.65);
    tone(c, o, t + 1.2, "square", 1320, 1320, 0.06, 0.06);
    tone(c, o, t + 1.29, "square", 1760, 1760, 0.09, 0.06);
    return 1.65;
  },
  // crate claimed: latches pop, then a sparkly reward fanfare
  crate: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.08, "highpass", 3000, 0.25);
    tone(c, o, t, "triangle", 330, 300, 0.12, 0.25);
    [784, 988, 1175, 1568].forEach((f, i) =>
      tone(c, o, t, "triangle", f, f, 0.16, 0.16, 0.06 + i * 0.07),
    );
    tone(c, o, t + 0.34, "sine", 2349, 2600, 0.3, 0.07);
    return 0.66;
  },
  // ---- the Goliath ----
  // stabiliser spikes driven home: two deep thuds, then the hydraulics let out a long hiss
  anchor: (c, o, t, n) => {
    for (const d of [0, 0.11]) {
      tone(c, o, t + d, "sine", 95, 34, 0.32, 0.7);
      noiseBurst(c, o, t + d, n, 0.12, "lowpass", 700, 0.45, 120);
    }
    noiseBurst(c, o, t + 0.18, n, 0.9, "highpass", 2400, 0.16, 5200);
    noiseBurst(c, o, t + 0.2, n, 0.6, "bandpass", 900, 0.08, 400);
    return 1.12;
  },
  // packing up: a burst of steam, locks clanking open one after another, a rising hydraulic groan
  packup: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.8, "highpass", 3200, 0.2, 6000);
    for (const [d, f] of [
      [0.1, 760],
      [0.26, 640],
      [0.4, 820],
    ] as const) {
      tone(c, o, t + d, "triangle", f, f * 0.7, 0.07, 0.09);
      noiseBurst(c, o, t + d, n, 0.04, "highpass", 2600, 0.12);
    }
    tone(c, o, t + 0.3, "sawtooth", 70, 120, 0.8, 0.05);
    return 1.12;
  },
  // a Goliath's footfall: a heavy, muffled thump with a little metal in it
  stomp: (c, o, t, n, pitch) => {
    tone(c, o, t, "sine", 70 * pitch, 30 * pitch, 0.22, 0.6);
    noiseBurst(c, o, t, n, 0.14, "lowpass", 420, 0.4, 90);
    tone(c, o, t + 0.01, "triangle", 240 * pitch, 180 * pitch, 0.05, 0.03);
    return 0.24;
  },
  // a Goliath goes down: a long metal groan, then the crash of it hitting the ground and a rumble
  topple: (c, o, t, n) => {
    tone(c, o, t, "sawtooth", 140, 62, 0.55, 0.06);
    tone(c, o, t, "square", 210, 96, 0.5, 0.025);
    noiseBurst(c, o, t + 0.3, n, 1.3, "lowpass", 1300, 1, 45);
    tone(c, o, t + 0.3, "sine", 60, 20, 1.1, 1);
    noiseBurst(c, o, t + 0.34, n, 0.25, "highpass", 2400, 0.3);
    [0.42, 0.55, 0.7].forEach((d, i) =>
      tone(c, o, t + d, "triangle", 620 - i * 90, 420 - i * 60, 0.08, 0.05),
    );
    return 1.65;
  },
  // a weapon system knocked out: a crackle of sparks and a power-down whine
  offline: (c, o, t, n) => {
    for (let i = 0; i < 4; i++)
      noiseBurst(
        c,
        o,
        t + i * 0.045 + Math.random() * 0.02,
        n,
        0.03,
        "highpass",
        3800,
        0.22,
      );
    tone(c, o, t + 0.05, "sawtooth", 880, 90, 0.6, 0.07);
    tone(c, o, t + 0.05, "sine", 440, 60, 0.6, 0.08);
    return 0.68;
  },
  // a weapon system rebooting: a power-up whine climbing to a ready beep
  reboot: (c, o, t) => {
    tone(c, o, t, "sawtooth", 110, 880, 0.75, 0.05);
    tone(c, o, t, "sine", 220, 1320, 0.75, 0.06);
    tone(c, o, t + 0.8, "square", 1568, 1568, 0.07, 0.06);
    tone(c, o, t + 0.9, "square", 2093, 2093, 0.1, 0.06);
    return 1.02;
  },
  // a welding arc on the Gantry: a quiet buzzing sizzle
  weld: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.35, "bandpass", 5200, 0.12, 3600);
    tone(c, o, t, "square", 120, 118, 0.3, 0.012);
    return 0.38;
  },
  // a Goliath walks off its Gantry: the eye powers up with a rising chord, the cradle unlocks with a clank
  rollout: (c, o, t, n) => {
    noiseBurst(c, o, t, n, 0.08, "highpass", 2800, 0.2);
    tone(c, o, t, "triangle", 300, 260, 0.14, 0.2);
    [196, 247, 294, 392].forEach((f, i) =>
      tone(c, o, t + 0.1 + i * 0.08, "sawtooth", f, f * 2, 0.5, 0.035),
    );
    tone(c, o, t + 0.5, "sine", 784, 784, 0.6, 0.07);
    return 1.12;
  },
  // two Condors hook onto a Goliath: clamps biting, then the rotors bite into the air with a gust
  hook: (c, o, t, n) => {
    for (const d of [0, 0.09]) {
      tone(c, o, t + d, "triangle", 980, 700, 0.06, 0.08);
      noiseBurst(c, o, t + d, n, 0.04, "highpass", 3000, 0.15);
    }
    noiseBurst(c, o, t + 0.12, n, 0.7, "bandpass", 300, 0.4, 1200);
    tone(c, o, t + 0.12, "sine", 90, 130, 0.6, 0.12);
    return 0.84;
  },
  // Robot Love: a sweet, bell-like rising chime with a soft shimmer
  love: (c, o, t) => {
    [523, 659, 784, 1047, 1319].forEach((f, i) =>
      tone(c, o, t, "sine", f, f, 0.7, 0.08, i * 0.11),
    );
    [1047, 1319, 1568].forEach((f, i) =>
      tone(c, o, t, "triangle", f * 2, f * 2, 0.5, 0.025, 0.55 + i * 0.09),
    );
    tone(c, o, t + 0.2, "sine", 262, 262, 1.2, 0.07);
    return 1.45;
  },
};
