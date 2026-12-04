/* ============================================================
   Sound: generative wind, birdsong, crickets, chimes. WebAudio,
   started from the first click.
   ============================================================ */
export const Sound = {
  ctx: null,
  muted: false,
  started: false,
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      this.ctx = null;
      return;
    }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    this.master.connect(comp);
    comp.connect(c.destination);
    this.sfx = c.createGain();
    this.sfx.gain.value = 0.55;
    this.sfx.connect(this.master);
    this.amb = c.createGain();
    this.amb.gain.value = 0.0;
    this.amb.connect(this.master);
    // reverb
    this.rev = c.createConvolver();
    const len = c.sampleRate * 2.6,
      ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++)
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
    }
    this.rev.buffer = ir;
    this.revGain = c.createGain();
    this.revGain.gain.value = 0.35;
    this.rev.connect(this.revGain);
    this.revGain.connect(this.master);
    // noise
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      nd = nb.getChannelData(0);
    let b0 = 0;
    for (let i = 0; i < nd.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.985 * b0 + 0.15 * w;
      nd[i] = b0 * 0.9;
    }
    this.noiseBuf = nb;
    // wind bed
    const src = c.createBufferSource();
    src.buffer = nb;
    src.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 520;
    lp.Q.value = 0.6;
    const wg = c.createGain();
    wg.gain.value = 0.22;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoG = c.createGain();
    lfoG.gain.value = 260;
    lfo.connect(lfoG);
    lfoG.connect(lp.frequency);
    const lfo2 = c.createOscillator();
    lfo2.frequency.value = 0.11;
    const lfo2G = c.createGain();
    lfo2G.gain.value = 0.09;
    lfo2.connect(lfo2G);
    lfo2G.connect(wg.gain);
    src.connect(lp);
    lp.connect(wg);
    wg.connect(this.amb);
    src.start();
    lfo.start();
    lfo2.start();
    this.windGain = wg;
    // crickets bed (night/dusk)
    const co = c.createOscillator();
    co.type = "sine";
    co.frequency.value = 4400;
    const am = c.createGain();
    am.gain.value = 0;
    const amO = c.createOscillator();
    amO.frequency.value = 38;
    const amG = c.createGain();
    amG.gain.value = 0.5;
    const pulse = c.createOscillator();
    pulse.frequency.value = 1.9;
    const pulseG = c.createGain();
    pulseG.gain.value = 0.5;
    const cg = c.createGain();
    cg.gain.value = 0.0;
    amO.connect(amG);
    amG.connect(am.gain);
    pulse.connect(pulseG);
    pulseG.connect(am.gain);
    co.connect(am);
    am.connect(cg);
    cg.connect(this.amb);
    co.start();
    amO.start();
    pulse.start();
    this.cricketGain = cg;
    this.started = true;
    this.scheduleBirds();
  },
  resume() {
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  },
  setMuted(m) {
    this.muted = m;
    if (this.master)
      this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.08);
  },
  setScene(mood) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.amb.gain.setTargetAtTime(0.55, t, 1.2);
    const night = mood === "night",
      dusk = mood === "dusk" || mood === "savanna";
    this.cricketGain.gain.setTargetAtTime(
      night ? 0.035 : dusk ? 0.016 : 0,
      t,
      1.5,
    );
    this.windGain.gain.setTargetAtTime(
      mood === "winter" ? 0.32 : mood === "misty" ? 0.14 : 0.22,
      t,
      1.5,
    );
    this.birdRate = night ? 0 : mood === "winter" ? 0.3 : dusk ? 0.5 : 1;
  },
  scheduleBirds() {
    const next = () => {
      const wait = 3500 + Math.random() * 7000;
      setTimeout(() => {
        if (!this.muted && this.birdRate && Math.random() < this.birdRate)
          this.chirp();
        next();
      }, wait);
    };
    next();
  },
  chirp() {
    const c = this.ctx;
    if (!c || c.state !== "running") return;
    const t0 = c.currentTime + 0.02,
      pan = c.createStereoPanner ? c.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = Math.random() * 1.6 - 0.8;
      pan.connect(this.amb);
    }
    const out = pan || this.amb;
    const base = 2600 + Math.random() * 1600,
      n = 2 + Math.floor(Math.random() * 4),
      kind = Math.random();
    for (let i = 0; i < n; i++) {
      const t = t0 + i * (0.11 + Math.random() * 0.06);
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = "sine";
      const f0 = base * (kind < 0.5 ? 1 : 1.25),
        f1 = base * (kind < 0.5 ? 1.35 : 0.8);
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + 0.07);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      o.connect(g);
      g.connect(out);
      g.connect(this.rev);
      o.start(t);
      o.stop(t + 0.12);
    }
  },
  tone(freq, t, dur, gain, type = "sine", toRev = 0.6) {
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.sfx);
    if (toRev) {
      const rg = c.createGain();
      rg.gain.value = toRev;
      g.connect(rg);
      rg.connect(this.rev);
    }
    o.start(t);
    o.stop(t + dur + 0.05);
  },
  bell(freq, when = 0, vol = 1) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    this.tone(freq, t, 1.8, 0.16 * vol);
    this.tone(freq * 2.0, t, 0.9, 0.05 * vol);
    this.tone(freq * 3.01, t, 0.5, 0.025 * vol);
    this.tone(freq * 4.2, t, 0.25, 0.012 * vol);
  },
  scale: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
  found(i) {
    const n = this.scale[Math.min(i, this.scale.length - 1)];
    const f = 523.25 * Math.pow(2, n / 12);
    this.bell(f);
    this.bell(f * 1.5, 0.09, 0.5);
  },
  miss() {
    if (!this.ctx || this.muted) return;
    const c = this.ctx,
      t = c.currentTime;
    const o = c.createOscillator(),
      g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(95, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g);
    g.connect(this.sfx);
    o.start(t);
    o.stop(t + 0.22);
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1400;
    bp.Q.value = 1.2;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.18, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    s.connect(bp);
    bp.connect(ng);
    ng.connect(this.sfx);
    s.start(t, Math.random());
    s.stop(t + 0.08);
  },
  complete() {
    [0, 4, 7, 12, 16].forEach((n, i) =>
      this.bell(392 * Math.pow(2, n / 12), i * 0.11, 0.9),
    );
  },
  quizRight() {
    this.bell(659.25);
    this.bell(987.77, 0.1, 0.6);
  },
  quizWrong() {
    this.miss();
  },
  whoosh(dur = 1.6, vol = 0.18) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx,
      t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(260, t);
    bp.frequency.exponentialRampToValueAtTime(1800, t + dur * 0.6);
    bp.frequency.exponentialRampToValueAtTime(500, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bp);
    bp.connect(g);
    g.connect(this.sfx);
    s.start(t);
    s.stop(t + dur + 0.1);
  },
  grow() {
    this.whoosh(2.4, 0.08);
    [0, 7, 12, 19].forEach((n, i) =>
      this.bell(261.63 * 2 * Math.pow(2, n / 12), 0.6 + i * 0.42, 0.35),
    );
  },
  /* a small sound for some finds: the thing itself answering */
  kind(k) {
    if (!this.ctx || this.muted || this.ctx.state !== "running") return;
    const c = this.ctx;
    if (k === "bird" || k === "nest") setTimeout(() => this.chirp(), 260);
    else if (k === "owl") {
      for (const [dt, f] of [
        [0.3, 392],
        [0.62, 370],
      ]) {
        const t = c.currentTime + dt,
          o = c.createOscillator(),
          g = c.createGain(),
          lp = c.createBiquadFilter();
        o.type = "triangle";
        o.frequency.setValueAtTime(f * 1.04, t);
        o.frequency.exponentialRampToValueAtTime(f, t + 0.25);
        lp.type = "lowpass";
        lp.frequency.value = 900;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.13, t + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
        o.connect(lp);
        lp.connect(g);
        g.connect(this.sfx);
        g.connect(this.rev);
        o.start(t);
        o.stop(t + 0.42);
      }
    } else if (k === "chime")
      [1568, 2093, 1760, 2637].forEach((f, i) =>
        this.bell(f, 0.3 + i * 0.16 + Math.random() * 0.05, 0.42),
      );
    else if (k === "lantern" || k === "birdhouse" || k === "door")
      this.bell(1046.5, 0.28, 0.35);
    else if (k === "squirrel") {
      for (let i = 0; i < 5; i++) {
        const t = c.currentTime + 0.3 + i * 0.07,
          s = c.createBufferSource(),
          bp = c.createBiquadFilter(),
          g = c.createGain();
        s.buffer = this.noiseBuf;
        bp.type = "bandpass";
        bp.frequency.value = 3200 + Math.random() * 900;
        bp.Q.value = 6;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.5, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
        s.connect(bp);
        bp.connect(g);
        g.connect(this.sfx);
        s.start(t, Math.random());
        s.stop(t + 0.06);
      }
    } else if (k === "kite" || k === "shaken") this.whoosh(0.8, 0.07);
  },
  hint() {
    this.whoosh(0.9, 0.08);
    this.bell(1174.66, 0.05, 0.4);
    this.bell(1567.98, 0.2, 0.3);
  },
  tick() {
    if (!this.ctx || this.muted) return;
    this.tone(1320, this.ctx.currentTime, 0.06, 0.03, "triangle", 0.1);
  },
};
