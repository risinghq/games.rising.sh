/**
 * The adaptive procedural soundtrack. A lookahead scheduler on the
 * AudioContext clock (not setTimeout timing) asks the Composer (score/)
 * for each 16th step and synthesises it: a voice-led pad that is always
 * there, a calm melody while you build, a bass pulse once units are in
 * contact, drums when a fight is on screen and an arpeggio when it gets
 * intense (with a tritone alarm while your base is hit). Each biome has
 * its own mode, progression and timbres. Stingers mark victory, defeat and
 * announced big moments; the score is ducked by big sounds (audio.ts),
 * muffled while paused, and stops when the tab is hidden. A quiet biome
 * ambience bed (ambience.ts) rides under it.
 *
 * Budget: 8 persistent pad oscillators plus at most 10 transient voices
 * (14 during a stinger); drums and ambience reuse shared noise buffers.
 */
import type { Biome } from "../../sim/types";
import type { Announcement } from "../announce";
import {
  Composer,
  FLAVOURS,
  LAYERS,
  layerTargets,
  stinger,
  stingerFor,
  type Flavour,
  type MusicLayer,
  type MusicMode,
  type NoteEvent,
  type StingerKind
} from "../score";
import { buildGraph, tuneGraph, type Graph, type MusicEngine } from "./graph";
import { Pad } from "./pad";
import { Voices } from "./voices";

/** Seconds of music scheduled ahead of the audio clock. */
const LOOKAHEAD = 0.2;
const TICK_MS = 25;
/** Mix level of each layer at full target. */
const LEVEL: Record<MusicLayer, number> = { pad: 0.17, bell: 0.32, bass: 0.26, drums: 0.85, arp: 0.42 };
/** Swing: odd 16ths of the hats and tabla land this fraction of a step late. */
const SWING = 0.1;

export interface MusicInput {
  /** Smoothed battle intensity 0–1 (BattleMood). */
  intensity: number;
  /** Our base is under fire. */
  alarm: boolean;
  paused: boolean;
}

/** What exists once the audio engine is attached. */
interface Rig {
  g: Graph;
  pad: Pad;
  voices: Voices;
}

export class Music {
  private e: MusicEngine | null = null;
  private rig: Rig | null = null;
  private mode: MusicMode | "off" = "off";
  private biome: Biome = "temperate";
  private enabled = true;
  private hidden = false;
  private running = false;
  private timer = 0;
  private composer = new Composer(FLAVOURS.temperate, (Math.random() * 1e9) | 0);
  private nextTime = 0;
  private padFlavour: Flavour | null = null;
  private input: MusicInput = { intensity: 0, alarm: false, paused: false };
  private bumpLevel = 0;
  private bumpUntil = 0;
  private lastLevel: Partial<Record<MusicLayer, number>> = {};
  private lastPaused: boolean | null = null;
  private stingerUntil = 0;
  private lastStinger = -Infinity;
  private finished = false;
  /** A sound duel's link mode: the reverb send is cut (its convolver idles, and nothing smears into the guard). */
  private dry = false;

  /**
   * `manual`: no internal timer; the caller drives pump() (offline renders).
   */
  constructor(private manual = false) {}

  /** Hook up to an audio engine (once audio is unlocked). */
  attach(e: MusicEngine): void {
    if (this.e) return;
    this.e = e;
    this.sync();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.sync();
  }

  /** Link mode (sfx.linkMode): bypass the reverb send while a sound duel runs. */
  setLinkMode(on: boolean): void {
    if (on === this.dry) return;
    this.dry = on;
    const g = this.rig?.g;
    if (!g) return;
    if (on) g.reverbSend.disconnect(g.reverb);
    else g.reverbSend.connect(g.reverb);
  }

  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    if (!this.running || this.manual) return;
    if (hidden) this.clearTimer();
    else this.startTimer();
  }

  /** Play the menu or battle score for a biome (switches on the next bar line). */
  play(mode: "menu" | "battle", biome: Biome): void {
    this.mode = mode;
    this.biome = biome;
    this.finished = false;
    this.composer.setFlavour(FLAVOURS[biome]);
    if (this.running && this.rig && this.e) {
      const ambience = this.rig.g.ambience;
      if (mode === "battle") ambience.start(biome, this.e.ctx.currentTime + 0.5);
      else ambience.stop(this.e.ctx.currentTime);
    }
    this.sync();
  }

  stop(): void {
    this.mode = "off";
    this.sync();
  }

  /** Per-frame state from the game scene. The scheduler tick refreshes the params. */
  update(input: MusicInput): void {
    this.input = input;
  }

  /**
   * The match ended: resolve into a victory fanfare, a defeat lament or, when
   * nobody won (Robot Love's draw), a sweet sting on the tonic major, and
   * settle on a quiet coda. Returns false when music is off (play the SFX
   * jingle instead).
   *
   * `love: false` is a draw that isn't Robot Love's (a sound duel's two
   * resigns on one tick, SOUND-DUEL.md "Resign"), or a duel that ended with no
   * result (GameScene.abort): the score settles on the held tonic and its
   * coda with no sting, since the love sting would tell of hearts that never
   * showed. Victory and defeat don't change with it.
   */
  finale(kind: "victory" | "defeat" | "draw", o: { love?: boolean } = {}): boolean {
    if (this.finished) return true;
    if (!this.running || !this.e || !this.rig) return false;
    this.finished = true;
    this.mode = "end";
    const t = this.nextBeat(0.04);
    this.renderEvents(this.composer.closeGates(), t);
    this.rig.pad.chord(this.composer.holdTonic(kind !== "defeat", 64).notes, t, this.composer.flavour, true);
    if (kind !== "draw" || o.love !== false) this.playStinger(kind, t, true);
    this.rig.g.ambience.stop(t + 2);
    return true;
  }

  /** Play a stinger at the next beat (announced big moments; other systems may call it). */
  sting(kind: StingerKind): void {
    if (!this.running || !this.e || this.finished || this.mode !== "battle") return;
    const now = this.e.ctx.currentTime;
    if (now < this.stingerUntil || now - this.lastStinger < 3.5) return;
    this.playStinger(kind, this.nextBeat(0.03), false);
  }

  /** Announcements: 'epic' lines get a rising call, 'bad' ones a warning stab (and raise the tension). */
  announced(a: Announcement): void {
    const kind = stingerFor(a);
    if (!kind) return;
    if (kind === "bad" && this.e) {
      this.bumpLevel = 0.4;
      this.bumpUntil = this.e.ctx.currentTime + 8;
    }
    this.sting(kind);
  }

  /** Debug/test view of the live state. */
  get state(): {
    running: boolean;
    mode: string;
    biome: Biome;
    bpm: number;
    step: number;
    intensity: number;
    gates: Record<MusicLayer, boolean>;
    voices: number;
    noise: number;
  } {
    return {
      running: this.running,
      mode: this.mode,
      biome: this.composer.flavour.biome,
      bpm: this.composer.bpm,
      step: this.composer.step,
      intensity: this.effectiveIntensity(),
      gates: { ...this.composer.gates },
      voices: (this.rig?.voices.live ?? 0) + (this.rig?.g.ambience.live ?? 0),
      noise: this.rig?.voices.liveNoise ?? 0
    };
  }

  // ------------------------------------------------------------ control ---

  private sync(): void {
    const want = !!this.e && this.enabled && this.mode !== "off";
    if (want && !this.running) this.start();
    else if (!want && this.running) this.halt();
  }

  private start(): void {
    const e = this.e!;
    if (!this.rig) {
      const g = buildGraph(e, this.dry);
      this.rig = { g, pad: new Pad(e.ctx, g), voices: new Voices(e, g) };
    }
    const { g, pad } = this.rig;
    const now = e.ctx.currentTime;
    this.running = true;
    g.fade.gain.cancelScheduledValues(now);
    g.fade.gain.setValueAtTime(g.fade.gain.value, now);
    g.fade.gain.setTargetAtTime(1, now, 0.6);
    const f = this.composer.flavour;
    this.applyFlavour(f, now);
    pad.start(now, f, this.composer.voicing);
    if (this.mode === "battle") g.ambience.start(this.biome, now + 0.3);
    this.nextTime = now + 0.08;
    this.lastLevel = {};
    this.lastPaused = null;
    if (!this.manual && !this.hidden) this.startTimer();
  }

  private halt(): void {
    const { g, pad } = this.rig!;
    const now = this.e!.ctx.currentTime;
    this.running = false;
    this.clearTimer();
    g.fade.gain.cancelScheduledValues(now);
    g.fade.gain.setValueAtTime(g.fade.gain.value, now);
    g.fade.gain.setTargetAtTime(0, now, 0.12);
    pad.stop(now + 0.8);
    g.ambience.stop(now);
  }

  /** Apply a biome's timbres to the graph and the running pad. */
  private applyFlavour(f: Flavour, at: number): void {
    const { g, pad } = this.rig!;
    this.padFlavour = f;
    tuneGraph(g, f, at);
    pad.retune(f, at);
  }

  private startTimer(): void {
    this.clearTimer();
    this.timer = window.setInterval(() => this.pump(), TICK_MS);
    this.pump();
  }

  private clearTimer(): void {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = 0;
  }

  private effectiveIntensity(): number {
    const now = this.e?.ctx.currentTime ?? 0;
    return Math.max(this.input.intensity, now < this.bumpUntil ? this.bumpLevel : 0);
  }

  /** Our base is under fire in a battle: the score sharpens. */
  private alarmed(): boolean {
    return this.input.alarm && this.mode === "battle";
  }

  /** The time of the next beat at least `lead` seconds from now. */
  private nextBeat(lead: number): number {
    const now = this.e!.ctx.currentTime;
    const sec = this.composer.stepSeconds;
    // nextTime is the start of composer.step; beats fall every 4 steps
    let t = this.nextTime - (this.composer.step % 4) * sec;
    while (t < now + lead) t += 4 * sec;
    return t;
  }

  /** Schedule everything up to the lookahead horizon (called every 25 ms, or by an offline driver). */
  pump(): void {
    const e = this.e;
    const g = this.rig?.g;
    if (!e || !g || !this.running) return;
    const now = e.ctx.currentTime;
    this.updateParams(g, now);
    // fell far behind (a stalled main thread): skip ahead rather than cram
    if (this.nextTime < now - 0.5) this.nextTime = now + 0.02;
    const horizon = now + LOOKAHEAD;
    let guard = 64;
    while (this.nextTime < horizon && guard-- > 0) {
      const t = this.nextTime;
      const step = this.composer.step;
      const ev = this.composer.next({
        mode: this.mode === "off" ? "battle" : this.mode,
        intensity: this.effectiveIntensity(),
        alarm: this.input.alarm
      });
      // a step that is already late keeps its state changes but drops its notes
      this.renderEvents(t < now - 0.01 ? ev.filter((x) => x.kind === "gate" || x.kind === "chord") : ev, Math.max(t, now), step);
      this.nextTime = t + this.composer.stepSeconds;
    }
    g.ambience.tick(horizon);
  }

  private updateParams(g: Graph, now: number): void {
    const mode = this.mode === "off" ? "battle" : this.mode;
    const I = this.effectiveIntensity();
    const tg = layerTargets(mode, I, this.alarmed());
    for (const l of LAYERS) {
      const v = tg[l] * LEVEL[l];
      const last = this.lastLevel[l];
      if (last !== undefined && Math.abs(v - last) < 0.004) continue;
      this.lastLevel[l] = v;
      g.level[l].gain.setTargetAtTime(v, now, last === undefined ? 0.05 : 0.5);
    }
    if (this.lastPaused !== this.input.paused) {
      this.lastPaused = this.input.paused;
      const p = this.input.paused;
      g.muffle.frequency.setTargetAtTime(p ? 420 : 18000, now, p ? 0.12 : 0.3);
      g.bed.gain.setTargetAtTime(p ? 0.75 : 1, now, 0.2);
    }
    g.ambience.duck(mode === "battle" ? I : 1, now);
  }

  // ------------------------------------------------------------- render ---

  private renderEvents(ev: readonly NoteEvent[], t: number, step = 0): void {
    const { g, pad, voices } = this.rig!;
    const f = this.composer.flavour;
    if (f !== this.padFlavour) this.applyFlavour(f, t);
    const sec = this.composer.stepSeconds;
    const swung = step % 2 === 1 ? t + SWING * sec : t;
    for (const x of ev) {
      switch (x.kind) {
        case "gate":
          g.gate[x.layer].gain.setTargetAtTime(x.on ? 1 : 0, t, x.on ? 0.03 : 0.6);
          break;
        case "chord":
          pad.chord(x.notes, t, f, false);
          break;
        case "bass":
          voices.bass(t, x.midi, x.len * sec, x.vel, f, this.alarmed());
          break;
        case "bell":
          voices.bell(t, f.bell, x.midi, Math.max(0.5, x.len * sec), x.vel * (this.mode === "menu" ? 0.8 : 1));
          break;
        case "arp":
          voices.arp(t, x.midi, x.vel, f);
          break;
        case "drum":
          voices.drum(x.voice === "hat" || x.voice === "open" || x.voice === "tak" ? swung : t, x.voice, x.vel);
          break;
      }
    }
    // the arp brightens with the alarm and with intensity
    if (step % 16 === 0) {
      const open = this.alarmed() ? 4200 : this.mode === "menu" ? 1300 : 1900 + 1200 * this.effectiveIntensity();
      g.arpFilter.frequency.setTargetAtTime(open, t, 0.4);
    }
  }

  private playStinger(kind: StingerKind, t: number, finale: boolean): void {
    const { g, voices } = this.rig!;
    const beat = 60 / this.composer.bpm;
    const notes = stinger(kind, this.composer.flavour, this.composer.root);
    const len = Math.max(...notes.map((n) => n.beat + n.len)) * beat;
    this.lastStinger = t;
    this.stingerUntil = t + len;
    // the bed steps back under the stinger
    g.bed.gain.setTargetAtTime(finale ? 0.6 : 0.55, t - 0.02, 0.05);
    g.bed.gain.setTargetAtTime(this.input.paused ? 0.75 : 1, t + len * 0.8, finale ? 1.5 : 0.4);
    const level = kind === "good" ? 0.6 : 1;
    for (const n of notes) {
      const at = t + n.beat * beat;
      const dur = n.len * beat;
      const vel = n.vel * level;
      switch (n.voice) {
        case "brass":
          voices.brass(at, n.midi, dur, vel);
          break;
        case "lead":
          for (const m of n.midi) voices.lead(at, m, dur, vel);
          break;
        case "bell":
          for (const m of n.midi) voices.stingBell(at, m, dur, vel);
          break;
        case "tom":
        case "crash":
          voices.drum(at, n.voice, vel, g.sting);
          break;
        case "swell":
          voices.swell(at, dur, vel);
          break;
      }
    }
  }
}
