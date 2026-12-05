import type { MusicLayer, MusicMode, Flavour } from "./tuning";
import { LAYERS, MUSIC, wrapPitchClass } from "./tuning";
import { chordPcs, bassRoot, voiceLead } from "./harmony";
import type { MelodyNote } from "./melody";
import { phrase, melodyPlays } from "./melody";
import type { DrumVoice } from "./patterns";
import { drumBar, bassBar, arpBar, layerTargets } from "./patterns";

export type NoteEvent =
  | { kind: "gate"; layer: MusicLayer; on: boolean }
  | { kind: "chord"; notes: number[]; root: number }
  | { kind: "bass"; midi: number; len: number; vel: number }
  | { kind: "bell"; midi: number; len: number; vel: number }
  | { kind: "arp"; midi: number; vel: number }
  | { kind: "drum"; voice: DrumVoice; vel: number };

export interface MixState {
  mode: MusicMode;
  intensity: number;
  alarm: boolean;
}

/** Small deterministic PRNG (mulberry32) so phrases are reproducible in tests. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Turns the running mix state into note events, one 16th step at a time.
 * Layers switch on and off only on bar lines (so drums kick in on a
 * downbeat, with a crash); a new biome or tempo also waits for a bar line.
 */
export class Composer {
  flavour: Flavour;
  bpm: number = MUSIC.battleBpm;
  /** Steps since the current flavour began (drives bar / chord position). */
  step = 0;
  voicing: number[] = [];
  root = 0;
  readonly gates: Record<MusicLayer, boolean> = {
    pad: true,
    bell: false,
    bass: false,
    drums: false,
    arp: false,
  };
  private pending: Flavour | null = null;
  private melody: MelodyNote[] = [];
  private lastMelody: number | null = null;
  private bassLevel: 1 | 2 = 1;
  private drumLevel: 1 | 2 = 1;
  private alarm = false;
  /** A held chord (finale) overrides the progression for this many more steps. */
  private hold = 0;
  private rand: () => number;

  constructor(flavour: Flavour, seed = 1) {
    this.flavour = flavour;
    this.rand = rng(seed);
  }

  /** Switch biome at the next bar line. */
  setFlavour(f: Flavour): void {
    this.pending = f === this.flavour ? null : f;
  }

  get stepSeconds(): number {
    return 60 / this.bpm / 4;
  }

  /** Close every layer but the pad at once (stingers and the finale). */
  closeGates(keep: readonly MusicLayer[] = ["pad"]): NoteEvent[] {
    const ev: NoteEvent[] = [];
    for (const l of LAYERS)
      if (this.gates[l] && !keep.includes(l)) {
        this.gates[l] = false;
        ev.push({ kind: "gate", layer: l, on: false });
      }
    return ev;
  }

  /** Glide the pad to the tonic major (victory) or minor (defeat) chord and hold it. */
  holdTonic(
    major: boolean,
    steps: number,
  ): Extract<NoteEvent, { kind: "chord" }> {
    const t = this.flavour.tonic;
    const pcs = [t, t + (major ? 4 : 3), t + 7].map(wrapPitchClass);
    this.voicing = voiceLead(
      this.voicing.length ? this.voicing : null,
      pcs,
      MUSIC.padLo,
      MUSIC.padHi,
    );
    this.root = wrapPitchClass(t);
    this.hold = steps;
    this.melody = [];
    return { kind: "chord", notes: this.voicing, root: this.root };
  }

  /** The events of the next step. */
  next(mix: MixState): NoteEvent[] {
    const ev: NoteEvent[] = [];
    const sb = MUSIC.stepsPerBar;
    if (this.step % sb === 0) this.barLine(mix, ev);
    const f = this.flavour;
    const s = this.step;
    const inBar = s % sb;
    const inChord = s % MUSIC.stepsPerChord;
    const phraseIdx = Math.floor(s / MUSIC.stepsPerChord);
    const degree = f.progression[phraseIdx % f.progression.length]!;

    if (this.hold > 0) this.hold--;
    else if (inChord === 0 || this.voicing.length === 0)
      this.changeChord(f, degree, phraseIdx, ev);

    if (this.gates.bell) this.playBell(inChord, ev);
    if (this.gates.bass) this.playBass(f, degree, inBar, ev);
    if (this.gates.drums) this.playDrums(f, Math.floor(s / sb), inBar, ev);
    if (this.gates.arp) this.playArp(mix.mode === "menu", inBar, ev);

    this.step++;
    return ev;
  }

  /** On a bar line: take a pending biome, set the tempo, open or close layers and set the drive levels. */
  private barLine(mix: MixState, ev: NoteEvent[]): void {
    if (this.pending) {
      this.flavour = this.pending;
      this.pending = null;
      this.step = 0;
    }
    this.bpm = mix.mode === "menu" ? MUSIC.menuBpm : MUSIC.battleBpm;
    const tg = layerTargets(mix.mode, mix.intensity, mix.alarm);
    for (const l of LAYERS) {
      // hysteresis: harder to open than to stay open
      const on = this.gates[l] ? tg[l] > 0.02 : tg[l] > 0.08;
      if (on === this.gates[l]) continue;
      this.gates[l] = on;
      ev.push({ kind: "gate", layer: l, on });
      if (l === "drums" && on)
        ev.push({ kind: "drum", voice: "crash", vel: 0.8 });
    }
    this.drumLevel = mix.intensity >= MUSIC.drumsDriveAt ? 2 : 1;
    this.bassLevel = mix.intensity >= MUSIC.bassDriveAt ? 2 : 1;
    this.alarm = mix.alarm && mix.mode === "battle";
  }

  /** Voice-lead the pad to the next chord and write the melody over it. */
  private changeChord(
    f: Flavour,
    degree: number,
    phraseIdx: number,
    ev: NoteEvent[],
  ): void {
    this.voicing = voiceLead(
      this.voicing.length ? this.voicing : null,
      chordPcs(f, degree),
      MUSIC.padLo,
      MUSIC.padHi,
    );
    this.root = chordPcs(f, degree)[0]!;
    ev.push({ kind: "chord", notes: this.voicing, root: this.root });
    this.melody = melodyPlays(phraseIdx)
      ? phrase(f, degree, phraseIdx, this.lastMelody, this.rand)
      : [];
    const last = this.melody[this.melody.length - 1];
    if (last) this.lastMelody = last.midi;
  }

  private playBell(inChord: number, ev: NoteEvent[]): void {
    for (const n of this.melody)
      if (n.step === inChord)
        ev.push({ kind: "bell", midi: n.midi, len: n.len, vel: n.vel });
  }

  private playBass(
    f: Flavour,
    degree: number,
    inBar: number,
    ev: NoteEvent[],
  ): void {
    const root = this.hold > 0 ? f.tonic : bassRoot(f, degree);
    for (const h of bassBar(f, this.bassLevel))
      if (h.step === inBar)
        ev.push({
          kind: "bass",
          midi: root + h.interval,
          len: h.len,
          vel: h.vel,
        });
  }

  private playDrums(
    f: Flavour,
    bar: number,
    inBar: number,
    ev: NoteEvent[],
  ): void {
    const db = drumBar(f, this.drumLevel, bar);
    for (const [voice, steps] of Object.entries(db) as [
      DrumVoice,
      number[],
    ][]) {
      const v = steps[inBar] ?? 0;
      if (v > 0) ev.push({ kind: "drum", voice, vel: v });
    }
  }

  // the menu's arp is a slow 8th-note shimmer; battle runs 16ths
  private playArp(menu: boolean, inBar: number, ev: NoteEvent[]): void {
    if (menu && inBar % 2 !== 0) return;
    const notes = arpBar(this.voicing, this.root, this.alarm);
    ev.push({
      kind: "arp",
      midi: notes[inBar]!,
      vel: inBar % 4 === 0 ? 1 : 0.62,
    });
  }
}
