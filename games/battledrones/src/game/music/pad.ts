import { mtof, type Flavour } from "../../core/score";
import type { Graph } from "./graph";

interface PadVoice {
  a: OscillatorNode;
  b: OscillatorNode;
}

const DEFAULT_VOICING = [50, 57, 62, 65];
const PAN = [-0.45, 0.15, -0.15, 0.45];

/** The pad: persistent oscillator pairs, one per chord note, voice-led by retuning. */
export class Pad {
  private voices: PadVoice[] = [];

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly g: Graph,
  ) {}

  /** (Re)create the oscillators for a flavour and voicing. */
  start(at: number, f: Flavour, voicing: readonly number[]): void {
    const c = this.ctx;
    this.voices = (voicing.length ? voicing : DEFAULT_VOICING).map((m, i) => {
      const a = c.createOscillator();
      const b = c.createOscillator();
      a.type = f.pad.a;
      b.type = f.pad.b;
      a.frequency.value = mtof(m);
      b.frequency.value = mtof(m) * f.pad.bRatio;
      a.detune.value = -f.pad.detune;
      b.detune.value = f.pad.detune;
      const ga = c.createGain();
      ga.gain.value = 0.25;
      const gb = c.createGain();
      gb.gain.value = f.pad.bRatio > 1 ? 0.1 : 0.2;
      let sink: AudioNode = this.g.padFilter;
      if ("createStereoPanner" in c) {
        const p = c.createStereoPanner();
        p.pan.value = PAN[i] ?? 0;
        p.connect(this.g.padFilter);
        sink = p;
      }
      a.connect(ga).connect(sink);
      b.connect(gb).connect(sink);
      a.start(at);
      b.start(at);
      return { a, b };
    });
  }

  /** Biome timbre on the running oscillators. */
  retune(f: Flavour, at: number): void {
    for (const v of this.voices) {
      v.a.type = f.pad.a;
      v.b.type = f.pad.b;
      v.a.detune.setValueAtTime(-f.pad.detune, at);
      v.b.detune.setValueAtTime(f.pad.detune, at);
    }
  }

  /** Glide to a chord; `cancel` drops frequency moves already scheduled. */
  chord(
    notes: readonly number[],
    t: number,
    f: Flavour,
    cancel: boolean,
  ): void {
    notes.forEach((m, i) => {
      const v = this.voices[i];
      if (!v) return;
      if (cancel) {
        v.a.frequency.cancelScheduledValues(t);
        v.b.frequency.cancelScheduledValues(t);
      }
      v.a.frequency.setTargetAtTime(mtof(m), t, 0.09);
      v.b.frequency.setTargetAtTime(mtof(m) * f.pad.bRatio, t, 0.09);
    });
    // each chord breathes: a small dip into the change, then a filter bloom
    const art = this.g.padArtic.gain;
    art.setTargetAtTime(0.78, Math.max(0, t - 0.12), 0.04);
    art.setTargetAtTime(1, t, 0.5);
    const cut = this.g.padFilter.frequency;
    cut.setTargetAtTime(f.pad.cutoff * 0.55, Math.max(0, t - 0.1), 0.05);
    cut.setTargetAtTime(f.pad.cutoff, t, 0.9);
  }

  stop(at: number): void {
    for (const v of this.voices) {
      v.a.stop(at);
      v.b.stop(at);
    }
    this.voices = [];
  }
}
