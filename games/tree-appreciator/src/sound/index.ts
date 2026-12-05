import { startCrickets, startWind } from "./beds.js";
import { wakeAudioContext } from "@rising/audio-kit";
import { MASTER_GAIN, createBus, type Bus } from "./bus.js";
import { bell, chirp, hoot, scamper, thud, tone, whoosh } from "./voices.js";

/* Generative sound over WebAudio: wind, birdsong, crickets and chimes. The
   audio context starts from the first click, so every cue is a no-op until
   `init` has run. */

/* Semitones above the root for each successive find: a rising pentatonic. */
const FIND_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

const semitones = (root: number, n: number) => root * Math.pow(2, n / 12);

class SoundEngine {
  muted = false;
  private bus: Bus | null = null;
  private windLevel: GainNode | null = null;
  private cricketLevel: GainNode | null = null;
  private birdRate = 1;

  get ctx(): AudioContext | null {
    return this.bus ? this.bus.ctx : null;
  }

  init(): void {
    if (this.bus) return;
    const bus = createBus(this.muted);
    if (!bus) return;
    this.bus = bus;
    this.windLevel = startWind(bus);
    this.cricketLevel = startCrickets(bus);
    this.scheduleBirds();
  }

  resume(): void {
    if (this.bus) wakeAudioContext(this.bus.ctx);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.bus)
      this.bus.master.gain.setTargetAtTime(
        muted ? 0 : MASTER_GAIN,
        this.bus.ctx.currentTime,
        0.08,
      );
  }

  setScene(mood: string): void {
    const { bus, windLevel, cricketLevel } = this;
    if (!bus || !windLevel || !cricketLevel) return;
    const now = bus.ctx.currentTime;
    const night = mood === "night";
    const dusk = mood === "dusk" || mood === "savanna";
    bus.amb.gain.setTargetAtTime(0.55, now, 1.2);
    cricketLevel.gain.setTargetAtTime(
      night ? 0.035 : dusk ? 0.016 : 0,
      now,
      1.5,
    );
    windLevel.gain.setTargetAtTime(
      mood === "winter" ? 0.32 : mood === "misty" ? 0.14 : 0.22,
      now,
      1.5,
    );
    this.birdRate = night ? 0 : mood === "winter" ? 0.3 : dusk ? 0.5 : 1;
  }

  private scheduleBirds(): void {
    setTimeout(
      () => {
        if (!this.muted && Math.random() < this.birdRate) this.chirp();
        this.scheduleBirds();
      },
      3500 + Math.random() * 7000,
    );
  }

  private chirp(): void {
    if (this.bus) chirp(this.bus);
  }

  /* Run a cue only while the context exists and sound is on. */
  private audible(): Bus | null {
    return this.bus && !this.muted ? this.bus : null;
  }

  private bell(freq: number, delay = 0, volume = 1): void {
    const bus = this.audible();
    if (bus) bell(bus, freq, delay, volume);
  }

  found(index: number): void {
    const n = FIND_SCALE[Math.min(index, FIND_SCALE.length - 1)]!;
    const freq = semitones(523.25, n);
    this.bell(freq);
    this.bell(freq * 1.5, 0.09, 0.5);
  }

  miss(): void {
    const bus = this.audible();
    if (bus) thud(bus);
  }

  complete(): void {
    [0, 4, 7, 12, 16].forEach((n, i) =>
      this.bell(semitones(392, n), i * 0.11, 0.9),
    );
  }

  quizRight(): void {
    this.bell(659.25);
    this.bell(987.77, 0.1, 0.6);
  }

  quizWrong(): void {
    this.miss();
  }

  whoosh(duration = 1.6, volume = 0.18): void {
    const bus = this.audible();
    if (bus) whoosh(bus, duration, volume);
  }

  grow(): void {
    this.whoosh(2.4, 0.08);
    [0, 7, 12, 19].forEach((n, i) =>
      this.bell(semitones(523.26, n), 0.6 + i * 0.42, 0.35),
    );
  }

  hint(): void {
    this.whoosh(0.9, 0.08);
    this.bell(1174.66, 0.05, 0.4);
    this.bell(1567.98, 0.2, 0.3);
  }

  tick(): void {
    const bus = this.audible();
    if (bus) tone(bus, 1320, bus.ctx.currentTime, 0.06, 0.03, "triangle", 0.1);
  }

  /* A small sound for some finds: the thing itself answering. */
  kind(kind: string): void {
    const bus = this.audible();
    if (!bus || bus.ctx.state !== "running") return;
    if (kind === "bird" || kind === "nest") setTimeout(() => this.chirp(), 260);
    else if (kind === "owl") hoot(bus);
    else if (kind === "chime")
      [1568, 2093, 1760, 2637].forEach((f, i) =>
        this.bell(f, 0.3 + i * 0.16 + Math.random() * 0.05, 0.42),
      );
    else if (kind === "lantern" || kind === "birdhouse" || kind === "door")
      this.bell(1046.5, 0.28, 0.35);
    else if (kind === "squirrel") scamper(bus);
    else if (kind === "kite" || kind === "shaken") this.whoosh(0.8, 0.07);
  }
}

export const Sound = new SoundEngine();
