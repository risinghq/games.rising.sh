/**
 * Procedural sound effects: every sound is synthesised with WebAudio
 * (filtered noise bursts, oscillator sweeps) — zero audio assets to load.
 * Voices are rate-limited per sound and capped overall so a big battle
 * stays a rumble rather than a wall of clipping noise.
 *
 * The engine also owns the shared AudioContext and the mix: three buses
 * (sfx, music, voice) feed one master gain and the glue compressor. The
 * adaptive score (music.ts) and the announcer play into their own buses,
 * each with its own on/off setting, persisted with the master mute.
 *
 * The link guard (a sound duel's band guard) lives in guard.ts, the sound
 * recipes in recipes.ts, and the settings in settings.ts.
 */
import { LinkGuard, type GuardPlan, type LinkGuardOptions } from "./guard";
import { GLUE, setCompressor } from "./compressor";
import type { SfxName } from "./names";
import { RECIPES } from "./recipes";
import {
  AUDIO_SETTINGS_KEY,
  BUS_GAIN,
  LEGACY_MUTE_KEY,
  MASTER_GAIN,
  parseAudioSettings,
  type AudioChannel,
  type AudioSettings,
} from "./settings";
import { BATTLE, DUCKS, GAP, PRIORITY } from "./voicing";

/** What the music and voice layers need from the engine once audio is unlocked. */
export interface AudioEngine {
  ctx: AudioContext;
  /** Connect music here: it passes the duck stage and the Music on/off level. */
  musicIn: AudioNode;
  /** Connect announcer lines here (the Voice on/off level). */
  voiceIn: AudioNode;
  /** Shared 2 s white-noise buffer. */
  noise: AudioBuffer;
}

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buses: Record<AudioChannel, GainNode> | null = null;
  /** Music passes through this before its bus level; ducked by big sounds and voice lines. */
  private duckNode: GainNode | null = null;
  private duckUntil = 0;
  private noise: AudioBuffer | null = null;
  private last = new Map<SfxName, number>();
  private voices = 0;
  /** Game speed (awareness lane): battle sounds space out at 1.5–4×. */
  private tempo = 1;
  private readyFns = new Set<(e: AudioEngine) => void>();
  private changeFns = new Set<(s: AudioSettings) => void>();
  private wantUnlock = false;
  /** The glue compressor (the limiter while the guard is on). */
  private comp: DynamicsCompressorNode | null = null;
  private readonly guard = new LinkGuard();
  private link = false;
  readonly settings: AudioSettings;

  constructor() {
    let raw: string | null = null;
    let legacy: string | null = null;
    try {
      raw = localStorage.getItem(AUDIO_SETTINGS_KEY);
      legacy = localStorage.getItem(LEGACY_MUTE_KEY);
    } catch {
      /* ignore */
    }
    this.settings = parseAudioSettings(raw, legacy);
    if (typeof document !== "undefined") {
      // a hidden tab makes no sound and burns no battery; come back on return
      document.addEventListener("visibilitychange", () => {
        if (!this.ctx) return;
        if (document.hidden) void this.ctx.suspend();
        else void this.ctx.resume();
      });
      // Touch browsers only count pointerup/touchend (not pointerdown) as a
      // gesture that may start audio, and iOS can leave the context
      // suspended or "interrupted" after a call or an app switch: on every
      // gesture, create (once asked to) or resume the context until it runs
      const wake = () => {
        if (document.hidden) return;
        // creating the context outside an activating gesture leaves it suspended (and warns)
        const ua = (
          navigator as Navigator & { userActivation?: { isActive: boolean } }
        ).userActivation;
        if (ua && !ua.isActive) return;
        if (!this.ctx) {
          if (this.wantUnlock) this.unlock();
        } else if (this.ctx.state !== "running") void this.ctx.resume();
      };
      // the events that count as a user gesture: mouse down, touch/pen up, keys
      for (const ev of ["mousedown", "pointerup", "touchend", "keydown"])
        window.addEventListener(ev, wake, { capture: true, passive: true });
    }
  }

  /** Master mute (one tap): silences every bus. */
  get muted(): boolean {
    return this.settings.muted;
  }

  /** The live engine, once unlock() has created it. */
  get engine(): AudioEngine | null {
    if (!this.ctx || !this.buses || !this.duckNode || !this.noise) return null;
    return {
      ctx: this.ctx,
      musicIn: this.duckNode,
      voiceIn: this.buses.voice,
      noise: this.noise,
    };
  }

  /** Is this bus audible right now (not muted and switched on)? */
  enabled(ch: AudioChannel): boolean {
    return !this.settings.muted && this.settings[ch];
  }

  /** Start audio on the next user gesture (menu music, a rematch that skipped the menu). */
  unlockOnGesture(): void {
    this.wantUnlock = true;
  }

  /** Must be called from a user gesture (browsers block autoplay). */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.settings.muted ? 0 : MASTER_GAIN;
    // gentle compression glues overlapping battle sounds together
    const comp = this.ctx.createDynamicsCompressor();
    setCompressor(comp, GLUE);
    this.comp = comp;
    this.master.connect(comp).connect(this.ctx.destination);
    const bus = (ch: AudioChannel) => {
      const g = this.ctx!.createGain();
      g.gain.value = this.settings[ch] ? BUS_GAIN[ch] : 0;
      g.connect(this.master!);
      return g;
    };
    this.buses = { sfx: bus("sfx"), music: bus("music"), voice: bus("voice") };
    this.duckNode = this.ctx.createGain();
    this.duckNode.connect(this.buses.music);
    const len = this.ctx.sampleRate * 2; // 2 s: longer than any sound + its random offset
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    try {
      // a guard asked for before audio started (the rematch boot)
      this.applyGuard();
    } catch (err) {
      // the chain stays as it was; audio, the music and the announcer still start
      console.warn("link guard failed:", err);
    }
    const e = this.engine!;
    for (const fn of this.readyFns) fn(e);
  }

  /**
   * Link mode (a sound duel, from the Duel tap or the rematch boot until the
   * player leaves): no spoken lines (the announcer, radioCheck and the speech
   * priming skip speech; entering it cancels any line mid-word) and the
   * music skips its reverb. Transient: never saved. Changing it notifies
   * onChange subscribers.
   */
  get linkMode(): boolean {
    return this.link;
  }

  set linkMode(on: boolean) {
    if (on === this.link) return;
    this.link = on;
    if (on && typeof window !== "undefined") {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        /* ignore */
      }
    }
    for (const fn of this.changeFns) fn(this.settings);
  }

  /**
   * The sound link's band guard (SOUND-DUEL.md "Game audio guard"): on with
   * the link's band plan, off with null. On, it also turns linkMode on; off
   * turns it off. Safe to call before unlock() (applied when audio starts),
   * and again with another plan or cut while on (both move over 50 ms).
   */
  setLinkGuard(plan: GuardPlan | null, opts: LinkGuardOptions = {}): void {
    this.guard.request(plan, opts);
    this.linkMode = plan !== null;
    this.applyGuard();
  }

  /** The guard's current state: its plan, or null when off (or fading out). */
  get linkGuard(): GuardPlan | null {
    return this.guard.plan;
  }

  private applyGuard(): void {
    if (this.ctx && this.master && this.comp)
      this.guard.apply(this.ctx, this.master, this.comp);
  }

  /** Run `fn` with the engine as soon as audio is unlocked (now, if it already is). */
  onReady(fn: (e: AudioEngine) => void): () => void {
    this.readyFns.add(fn);
    const e = this.engine;
    if (e) fn(e);
    return () => this.readyFns.delete(fn);
  }

  /** Subscribe to settings changes (mute or any bus switch). */
  onChange(fn: (s: AudioSettings) => void): () => void {
    this.changeFns.add(fn);
    return () => this.changeFns.delete(fn);
  }

  setMuted(m: boolean): void {
    this.settings.muted = m;
    if (this.master && this.ctx)
      this.master.gain.setTargetAtTime(
        m ? 0 : MASTER_GAIN,
        this.ctx.currentTime,
        0.05,
      );
    this.saved();
  }

  /** Switch one bus (Music / SFX / Voice) on or off. */
  setChannel(ch: AudioChannel, on: boolean): void {
    this.settings[ch] = on;
    if (this.buses && this.ctx)
      this.buses[ch].gain.setTargetAtTime(
        on ? BUS_GAIN[ch] : 0,
        this.ctx.currentTime,
        0.08,
      );
    this.saved();
  }

  /** Announcer words on/off (off leaves unit chirps and radio codes on the voice bus). */
  setSpeech(on: boolean): void {
    this.settings.speech = on;
    this.saved();
  }

  private saved(): void {
    try {
      localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(this.settings));
      localStorage.removeItem(LEGACY_MUTE_KEY);
    } catch {
      /* ignore */
    }
    for (const fn of this.changeFns) fn(this.settings);
  }

  /**
   * Duck the music by `db` decibels for `seconds` (then recover over ~0.4 s):
   * big explosions, alarms and announcer lines cut through the score.
   */
  duck(db: number, seconds: number): void {
    const ctx = this.ctx;
    const node = this.duckNode;
    if (!ctx || !node) return;
    const now = ctx.currentTime;
    const g = node.gain;
    const level = Math.pow(10, -Math.abs(db) / 20);
    // a deeper or longer duck may extend a running one, never cut it short
    const until = Math.max(this.duckUntil, now + seconds);
    this.duckUntil = until;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.setTargetAtTime(Math.min(level, g.value), now, 0.03);
    g.setTargetAtTime(1, until, 0.4);
  }

  /** Game speed: at k× the sim makes k× the shots, so battle sounds' minimum gaps stretch by k. */
  setTempo(k: number): void {
    this.tempo = Math.max(1, k);
  }

  /**
   * Play a sound at volume `vol` (0–1, already distance-attenuated by the
   * caller). `pitch` scales the recipe's frequencies where it supports it.
   */
  play(name: SfxName, vol = 1, pitch = 1): void {
    const ctx = this.ctx;
    // (`!(vol >= …)` also turns away NaN, which an AudioParam would throw on)
    if (!ctx || !this.buses || !this.enabled("sfx") || !(vol >= 0.03)) return;
    const now = ctx.currentTime;
    const minGap = (GAP[name] ?? 0.05) * (BATTLE.has(name) ? this.tempo : 1);
    if (now - (this.last.get(name) ?? -1) < minGap) return;
    // feedback cues keep two reserved voices so a loud battle can't swallow them
    if (this.voices > (PRIORITY.has(name) ? 16 : this.tempo > 1 ? 11 : 14))
      return;
    this.last.set(name, now);
    const duck = DUCKS[name];
    if (duck && vol >= 0.25) this.duck(duck[0] * Math.min(1, vol), duck[1]);
    const out = ctx.createGain();
    out.gain.value = vol;
    out.connect(this.buses.sfx);
    this.voices++;
    const dur = RECIPES[name](ctx, out, now, this.noise!, pitch);
    setTimeout(
      () => {
        this.voices--;
        out.disconnect();
      },
      (dur + 0.1) * 1000,
    );
  }
}

export const sfx = new Sfx();
