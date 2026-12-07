import { R, clamp, pick } from "../../core/shared.js";
import { UG } from "../../under/state.js";
import type { RulesAudio, RulesMood } from "../index.js";
import { AUDIO_MOODS } from "./moods.js";
import {
  chooseMoodName,
  maybePlayCaveDrip,
  maybePlayFireCrackle,
  maybePlayNightChirp,
  updateAmbienceBeds,
} from "./ambience.js";

const SCHEDULE_AHEAD_SECONDS = 0.25;
const BEATS_PER_PAD_CHORD = 16;
const MELODY_STEPS = [-2, -1, -1, 1, 1, 2, 0];
const MELODY_START_DEGREE = 5;

interface BeatContext {
  audio: RulesAudio;
  mood: RulesMood;
  index: number;
  time: number;
  secondsPerBeat: number;
}

function playPadChord({
  audio,
  mood,
  index,
  time,
  secondsPerBeat,
}: BeatContext): void {
  const inSecondHalfOfPhrase = index % 64 >= 32;
  const colorInterval =
    inSecondHalfOfPhrase && mood.scale.length > 3 ? mood.scale[3]! - 7 : 0;
  for (const interval of mood.padIntervals) {
    const note = mood.rootMidi - 12 + interval + colorInterval;
    audio.tone(
      audio.midiToFrequency(note),
      secondsPerBeat * BEATS_PER_PAD_CHORD,
      {
        type: "sawtooth",
        volume: 0.022,
        attackSeconds: 1.4,
        lowPassFrequencyHz: 700,
        startAt: time,
        output: audio.musicGain,
      },
    );
  }
}

function playBassNote({
  audio,
  mood,
  index,
  time,
  secondsPerBeat,
}: BeatContext): void {
  const inSecondHalfOfPattern = index % 32 >= 16;
  const note =
    mood.rootMidi - 24 + (inSecondHalfOfPattern ? mood.scale[2]! : 0);
  audio.tone(audio.midiToFrequency(note), secondsPerBeat * 3.5, {
    type: "sine",
    volume: 0.07,
    attackSeconds: 0.02,
    startAt: time,
    output: audio.musicGain,
  });
}

function maybePlayMelodyNote({
  audio,
  mood,
  index,
  time,
  secondsPerBeat,
}: BeatContext): void {
  const onBeatWeight = index % 2 === 0 ? 1 : 0.5;
  if (R() >= mood.melodyDensity * onBeatWeight) return;
  const highestDegree = mood.scale.length * 2 - 1;
  const degree = clamp(
    (audio.melodyDegree ?? MELODY_START_DEGREE) + pick(MELODY_STEPS),
    0,
    highestDegree,
  );
  audio.melodyDegree = degree;
  const octave = Math.floor(degree / mood.scale.length);
  const scaleSemitones = mood.scale[degree % mood.scale.length]!;
  const note = mood.rootMidi + scaleSemitones + octave * mood.octaveSemitones;
  audio.tone(audio.midiToFrequency(note), secondsPerBeat * 3, {
    type: "triangle",
    volume: 0.05,
    attackSeconds: 0.01,
    lowPassFrequencyHz: 2400,
    startAt: time,
    output: audio.musicGain,
    echo: true,
  });
}

function playDrumHit({ audio, index, time }: BeatContext): void {
  const isDownbeat = index % 4 === 0;
  audio.noise(0.08, {
    startFrequencyHz: isDownbeat ? 120 : 2000,
    volume: isDownbeat ? 0.12 : 0.04,
    filterType: isDownbeat ? "lowpass" : "highpass",
    startAt: time,
    output: audio.musicGain,
  });
}

function scheduleRulesMusic(
  audio: RulesAudio,
  context: AudioContext,
  mood: RulesMood,
): void {
  const secondsPerBeat = 60 / mood.tempoBpm / 2;
  while (audio.nextBeatTime < context.currentTime + SCHEDULE_AHEAD_SECONDS) {
    const beat: BeatContext = {
      audio,
      mood,
      index: audio.beatIndex++,
      time: audio.nextBeatTime,
      secondsPerBeat,
    };
    if (beat.index % BEATS_PER_PAD_CHORD === 0) playPadChord(beat);
    if (beat.index % 4 === 0) playBassNote(beat);
    maybePlayMelodyNote(beat);
    if (mood.hasDrums && beat.index % 2 === 0) playDrumHit(beat);
    audio.nextBeatTime += secondsPerBeat;
  }
}

export const AUDIO_MUSIC = {
  moods: AUDIO_MOODS,

  midiToFrequency(note: number): number {
    return 440 * Math.pow(2, (note - 69) / 12);
  },

  update(this: RulesAudio, deltaSeconds: number): void {
    const context = this.context;
    if (!this.enabled || !context) return;
    const underground = !!UG.zone;

    updateAmbienceBeds(this, context, underground);
    maybePlayNightChirp(this, deltaSeconds, underground);
    maybePlayCaveDrip(this, deltaSeconds, underground);
    maybePlayFireCrackle(this, deltaSeconds);

    this.currentMood = chooseMoodName(this, underground);
    const mood = this.moods[this.currentMood];
    if (mood) scheduleRulesMusic(this, context, mood);
  },
} satisfies Pick<RulesAudio, "moods" | "midiToFrequency" | "update">;
