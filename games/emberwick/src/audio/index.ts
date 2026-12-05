export type RulesVolumeKey = "master" | "music" | "sfx" | "amb";

export interface RulesToneOptions {
  type?: OscillatorType;
  volume?: number;
  delaySeconds?: number;
  endFrequencyMultiplier?: number;
  attackSeconds?: number;
  lowPassFrequencyHz?: number;
  startAt?: number;
  output?: AudioNode;
  echo?: boolean;
}

export interface RulesNoiseOptions {
  startFrequencyHz?: number;
  endFrequencyHz?: number;
  volume?: number;
  delaySeconds?: number;
  playbackRate?: number;
  filterType?: BiquadFilterType;
  quality?: number;
  attackSeconds?: number;
  startAt?: number;
  output?: AudioNode;
  echo?: boolean;
}

export interface RulesMood {
  rootMidi: number;
  scale: number[];
  tempoBpm: number;
  padIntervals: number[];
  melodyDensity: number;
  octaveSemitones: number;
  hasDrums?: boolean;
}

export interface RulesAudioBed {
  gain: GainNode;
  filter: BiquadFilterNode;
}

interface RulesAudioState {
  context: AudioContext | null;
  enabled: boolean;
  volume: Record<RulesVolumeKey, number>;
  muted: boolean;
  masterGain?: GainNode;
  musicGain?: GainNode;
  effectsGain?: GainNode;
  ambienceGain?: GainNode;
  echoDelay?: DelayNode;
  noiseBuffer?: AudioBuffer;
  ambienceBeds: Record<string, RulesAudioBed>;
  currentMood: string;
  forcedMood: string | null;
  beatIndex: number;
  nextBeatTime: number;
  melodyDegree?: number;
}

export interface RulesAudio extends RulesAudioState {
  init(): void;
  setVolume(key: RulesVolumeKey, value: number): void;
  toggleMute(): boolean;
  tone(
    frequencyHz: number,
    durationSeconds: number,
    options?: RulesToneOptions,
  ): void;
  noise(durationSeconds: number, options?: RulesNoiseOptions): void;
  blip(value?: number): void;
  click(): void;
  whoosh(kind: string): void;
  draw(): void;
  fizzle(): void;
  mend(): void;
  flare(): void;
  reveal(): void;
  wisp(): void;
  chime(count?: number): void;
  hurt(): void;
  gloamDie(): void;
  burn(): void;
  crash(): void;
  slam(): void;
  roar(): void;
  bossDie(): void;
  faint(): void;
  vision(): void;
  quest(): void;
  spark(): void;
  thud(): void;
  bolt(): void;
  bell(count?: number): void;
  dash(): void;
  step(surface: string): void;
  moods: Record<string, RulesMood>;
  midiToFrequency(note: number): number;
  update(deltaSeconds: number): void;
}

export const AUDIO_STATE: RulesAudioState = {
  context: null,
  enabled: false,
  volume: { master: 0.8, music: 0.55, sfx: 0.8, amb: 0.7 },
  muted: false,
  ambienceBeds: {},
  currentMood: "village",
  forcedMood: null,
  beatIndex: 0,
  nextBeatTime: 0,
};
