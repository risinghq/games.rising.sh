import {
  mtof,
  type BellKind,
  type DrumVoice,
  type Flavour,
} from "../../core/score";
import type { Graph, MusicEngine } from "./graph";

/** Transient-voice budget by priority (stingers may use the top of it). */
const CAP = { stinger: 14, bass: 10, drums: 10, bell: 9, arp: 8 } as const;
const NOISE_CAP = 8;

/**
 * The transient synth voices: each note is a few short-lived oscillators or
 * noise bursts routed into the graph. Voices over the budget are dropped.
 */
export class Voices {
  /** Oscillators now sounding. */
  live = 0;
  /** Noise bursts now sounding. */
  liveNoise = 0;

  constructor(
    private readonly e: MusicEngine,
    private readonly g: Graph,
  ) {}

  /** Book a transient oscillator if the budget allows it. */
  private osc(
    prio: keyof typeof CAP,
    type: OscillatorType,
    freq: number,
    t: number,
    end: number,
  ): OscillatorNode | null {
    if (this.live >= CAP[prio]) return null;
    const o = this.e.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.start(t);
    o.stop(end);
    this.live++;
    o.onended = () => {
      this.live--;
      o.disconnect();
    };
    return o;
  }

  private noiseSrc(
    t: number,
    end: number,
    rate = 1,
  ): AudioBufferSourceNode | null {
    if (this.liveNoise >= NOISE_CAP) return null;
    const s = this.e.ctx.createBufferSource();
    s.buffer = this.e.noise;
    s.playbackRate.value = rate;
    s.start(t, Math.random() * 0.5, end - t + 0.02);
    this.liveNoise++;
    s.onended = () => {
      this.liveNoise--;
      s.disconnect();
    };
    return s;
  }

  /** An exponential envelope gain: quick attack to `peak`, decay to silence by `end`. */
  private env(
    t: number,
    peak: number,
    attack: number,
    end: number,
    to: AudioNode,
    hold = 0,
  ): GainNode {
    const gn = this.e.ctx.createGain();
    const p = gn.gain;
    p.setValueAtTime(0.0001, t);
    p.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    if (hold > 0) p.setValueAtTime(Math.max(0.0002, peak), t + attack + hold);
    p.exponentialRampToValueAtTime(0.0001, end);
    gn.connect(to);
    return gn;
  }

  private highpass(to: AudioNode): BiquadFilterNode {
    const hp = this.e.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 4200;
    hp.connect(to);
    return hp;
  }

  /** `alarmed` opens the shared bass filter wider. */
  bass(
    t: number,
    midi: number,
    dur: number,
    vel: number,
    f: Flavour,
    alarmed: boolean,
  ): void {
    const end = t + Math.max(0.12, dur * 0.92);
    const o = this.osc("bass", f.bass.wave, mtof(midi), t, end + 0.02);
    if (!o) return;
    o.connect(
      this.env(
        t,
        0.55 * vel * (1 - 0.45 * f.bass.drive),
        0.006,
        end,
        this.g.bassFilter,
        Math.max(0, dur * 0.92 - 0.12),
      ),
    );
    // a pluck on the shared filter (bass notes never overlap)
    const cut = this.g.bassFilter.frequency;
    const base = alarmed ? f.bass.cutoff * 1.6 : f.bass.cutoff;
    cut.setTargetAtTime(base * 2.6, t, 0.004);
    cut.setTargetAtTime(base, t + 0.02, 0.07);
  }

  bell(
    t: number,
    kind: BellKind,
    midi: number,
    dur: number,
    vel: number,
  ): void {
    const out = this.g.level.bell;
    const fr = mtof(midi);
    switch (kind) {
      case "pluck": {
        // kalimba-ish: a triangle with a quick bright octave partial
        const end = t + Math.min(1.8, dur + 0.7);
        const o = this.osc("bell", "triangle", fr, t, end);
        if (!o) return;
        o.connect(this.env(t, 0.5 * vel, 0.004, end, out));
        const o2 = this.osc("bell", "sine", fr * 2, t, t + 0.3);
        o2?.connect(this.env(t, 0.16 * vel, 0.003, t + 0.28, out));
        break;
      }
      case "oud": {
        // plucked saw through a closing filter, sliding into pitch
        const end = t + Math.min(1.2, dur + 0.35);
        const o = this.osc("bell", "sawtooth", fr, t, end);
        if (!o) return;
        o.detune.setValueAtTime(-40, t);
        o.detune.setTargetAtTime(0, t, 0.02);
        const lp = this.e.ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.Q.value = 3;
        lp.frequency.setValueAtTime(3400, t);
        lp.frequency.exponentialRampToValueAtTime(650, t + 0.22);
        o.connect(lp).connect(this.env(t, 0.5 * vel, 0.004, end, out));
        break;
      }
      case "glass": {
        // FM bell: sine carrier, inharmonic modulator with a decaying index
        const end = t + Math.min(2.6, dur + 1.4);
        const o = this.osc("bell", "sine", fr, t, end);
        if (!o) return;
        const m = this.osc("bell", "sine", fr * 3.5, t, end);
        if (m) {
          const idx = this.e.ctx.createGain();
          idx.gain.setValueAtTime(fr * 1.4, t);
          idx.gain.exponentialRampToValueAtTime(fr * 0.05, t + 0.9);
          m.connect(idx).connect(o.frequency);
        }
        o.connect(this.env(t, 0.34 * vel, 0.003, end, out));
        break;
      }
      case "pan": {
        // steel pan: a sine with a short octave and a metallic third-harmonic strike,
        // blooming down into pitch
        const end = t + Math.min(1.6, dur + 0.9);
        const o = this.osc("bell", "sine", fr, t, end);
        if (!o) return;
        o.detune.setValueAtTime(18, t);
        o.detune.setTargetAtTime(0, t, 0.013);
        o.connect(this.env(t, 0.42 * vel, 0.003, end, out));
        const o2 = this.osc("bell", "sine", fr * 2, t, t + 0.5);
        o2?.connect(this.env(t, 0.2 * vel, 0.003, t + 0.48, out));
        const o3 = this.osc("bell", "sine", fr * 3, t, t + 0.12);
        o3?.connect(this.env(t, 0.08 * vel, 0.002, t + 0.11, out));
        break;
      }
      case "marimba": {
        // wooden: a sine with a short 4th-harmonic knock
        const end = t + Math.min(1.1, dur + 0.4);
        const o = this.osc("bell", "sine", fr, t, end);
        if (!o) return;
        o.connect(this.env(t, 0.55 * vel, 0.003, end, out));
        const k = this.osc("bell", "sine", fr * 4, t, t + 0.09);
        k?.connect(this.env(t, 0.2 * vel, 0.002, t + 0.08, out));
        break;
      }
    }
  }

  arp(t: number, midi: number, vel: number, f: Flavour): void {
    const end = t + 0.2;
    const o = this.osc("arp", f.arp, mtof(midi), t, end);
    if (!o) return;
    const peak =
      (f.arp === "sine" ? 0.75 : f.arp === "triangle" ? 0.6 : 0.5) * vel;
    o.connect(this.env(t, peak, 0.004, end, this.g.arpFilter));
  }

  /** `out` sends a stinger's drum to the stinger bus instead of the drum layer. */
  drum(t: number, voice: DrumVoice, vel0: number, out?: AudioNode): void {
    const g = this.g;
    const vel = vel0 * (0.9 + Math.random() * 0.18);
    const dest = out ?? g.level.drums;
    switch (voice) {
      case "kick": {
        const o = this.osc("drums", "sine", 210, t, t + 0.34);
        if (!o) return;
        o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
        o.connect(this.env(t, 0.95 * vel, 0.002, t + 0.32, dest));
        // the beater click is what a phone speaker actually plays
        const n = this.noiseSrc(t, t + 0.02);
        n?.connect(this.env(t, 0.32 * vel, 0.001, t + 0.014, g.takFilter));
        break;
      }
      case "snare": {
        const n = this.noiseSrc(t, t + 0.2);
        n?.connect(this.env(t, 0.85 * vel, 0.002, t + 0.18, g.snareFilter));
        const o = this.osc("drums", "triangle", 240, t, t + 0.1);
        if (o) {
          o.frequency.exponentialRampToValueAtTime(170, t + 0.08);
          o.connect(this.env(t, 0.45 * vel, 0.002, t + 0.09, dest));
        }
        break;
      }
      case "hat":
      case "open": {
        const len = voice === "open" ? 0.2 : 0.04;
        const n = this.noiseSrc(t, t + len + 0.01, 1.3);
        n?.connect(
          this.env(
            t,
            (voice === "open" ? 0.2 : 0.3) * vel,
            0.001,
            t + len,
            g.hatFilter,
          ),
        );
        break;
      }
      case "tak": {
        const o = this.osc("drums", "sine", 660, t, t + 0.09);
        if (o) {
          o.frequency.exponentialRampToValueAtTime(600, t + 0.06);
          o.connect(this.env(t, 0.28 * vel, 0.001, t + 0.08, dest));
        }
        const n = this.noiseSrc(t, t + 0.03);
        n?.connect(this.env(t, 0.25 * vel, 0.001, t + 0.025, g.takFilter));
        break;
      }
      case "dhum": {
        // the tabla's bass drum bends up as the palm presses
        const o = this.osc("drums", "sine", 105, t, t + 0.45);
        if (!o) return;
        o.frequency.exponentialRampToValueAtTime(150, t + 0.25);
        o.connect(this.env(t, 0.6 * vel, 0.004, t + 0.42, dest));
        break;
      }
      case "tom": {
        const o = this.osc(out ? "stinger" : "drums", "sine", 180, t, t + 0.5);
        if (!o) return;
        o.frequency.exponentialRampToValueAtTime(82, t + 0.32);
        o.connect(this.env(t, 0.8 * vel, 0.003, t + 0.48, dest));
        break;
      }
      case "crash": {
        const n = this.noiseSrc(t, t + 1.8, 0.9);
        n?.connect(
          this.env(
            t,
            0.2 * vel,
            0.003,
            t + 1.7,
            out ? this.highpass(out) : g.crashFilter,
          ),
        );
        break;
      }
    }
  }

  /** A stinger's soft sine bell on the stinger bus. */
  stingBell(t: number, midi: number, dur: number, vel: number): void {
    const end = t + dur + 1.2;
    const o = this.osc("stinger", "sine", mtof(midi), t, end);
    o?.connect(this.env(t, 0.12 * vel, 0.004, end, this.g.sting));
  }

  /** A reversed-cymbal rise into the next downbeat. */
  swell(t: number, dur: number, vel: number): void {
    const s = this.noiseSrc(t, t + dur, 0.8);
    if (!s) return;
    const gn = this.e.ctx.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(0.16 * vel, t + dur * 0.97);
    gn.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(gn).connect(this.highpass(this.g.sting));
  }

  /** A brass stab/chord: saws through one swelling lowpass. */
  brass(t: number, midis: readonly number[], dur: number, vel: number): void {
    const c = this.e.ctx;
    const end = t + dur + 0.25;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.exponentialRampToValueAtTime(2600, t + 0.07);
    lp.frequency.setTargetAtTime(1300, t + 0.1, 0.25);
    const amp = c.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(
      (0.2 * vel) / Math.sqrt(Math.max(1, midis.length)),
      t + 0.04,
    );
    amp.gain.setValueAtTime(
      (0.17 * vel) / Math.sqrt(Math.max(1, midis.length)),
      t + dur,
    );
    amp.gain.exponentialRampToValueAtTime(0.0001, end);
    lp.connect(amp).connect(this.g.sting);
    midis.forEach((m, i) => {
      const o = this.osc("stinger", "sawtooth", mtof(m), t, end + 0.02);
      if (!o) return;
      o.detune.value = (i % 2 ? 1 : -1) * 6;
      o.connect(lp);
    });
  }

  /** A singing lead line (the lament): saw + vibrato through a soft filter. */
  lead(t: number, midi: number, dur: number, vel: number): void {
    const c = this.e.ctx;
    const end = t + dur + 0.3;
    const o = this.osc("stinger", "sawtooth", mtof(midi), t, end);
    if (!o) return;
    const vib = this.osc("stinger", "sine", 5.2, t, end);
    if (vib) {
      const depth = c.createGain();
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(14, t + Math.min(0.6, dur));
      vib.connect(depth).connect(o.detune);
    }
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1500;
    lp.Q.value = 0.7;
    const amp = c.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(0.24 * vel, t + 0.08);
    amp.gain.setValueAtTime(0.21 * vel, t + dur);
    amp.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(lp).connect(amp).connect(this.g.sting);
  }
}
