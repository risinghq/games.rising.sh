import type { RulesMood } from "../index.js";

const SEMITONES_PER_OCTAVE = 12;

function defineMood(mood: Omit<RulesMood, "octaveSemitones">): RulesMood {
  return { ...mood, octaveSemitones: SEMITONES_PER_OCTAVE };
}

export const AUDIO_MOODS: Record<string, RulesMood> = {
  village: defineMood({
    rootMidi: 62,
    scale: [0, 2, 4, 7, 9],
    tempoBpm: 84,
    padIntervals: [0, 7, 16],
    melodyDensity: 0.55,
  }),
  night: defineMood({
    rootMidi: 57,
    scale: [0, 3, 5, 7, 10],
    tempoBpm: 70,
    padIntervals: [0, 7, 15],
    melodyDensity: 0.4,
  }),
  wild: defineMood({
    rootMidi: 55,
    scale: [0, 2, 3, 7, 9],
    tempoBpm: 74,
    padIntervals: [0, 7, 14],
    melodyDensity: 0.42,
  }),
  gloam: defineMood({
    rootMidi: 50,
    scale: [0, 1, 5, 6, 10],
    tempoBpm: 58,
    padIntervals: [0, 6, 13],
    melodyDensity: 0.3,
  }),
  under: defineMood({
    rootMidi: 45,
    scale: [0, 3, 5, 7, 8],
    tempoBpm: 60,
    padIntervals: [0, 7, 12],
    melodyDensity: 0.28,
  }),
  combat: defineMood({
    rootMidi: 52,
    scale: [0, 3, 5, 7, 10],
    tempoBpm: 118,
    padIntervals: [0, 7, 12],
    melodyDensity: 0.75,
    hasDrums: true,
  }),
  end: defineMood({
    rootMidi: 60,
    scale: [0, 2, 4, 7, 9],
    tempoBpm: 76,
    padIntervals: [0, 4, 7, 11],
    melodyDensity: 0.6,
  }),
  hush: defineMood({
    rootMidi: 50,
    scale: [0, 5, 7],
    tempoBpm: 50,
    padIntervals: [0, 7],
    melodyDensity: 0.15,
  }),
};
