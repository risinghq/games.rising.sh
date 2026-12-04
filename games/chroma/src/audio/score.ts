// Sixteen bars of waltz: a chord per bar and a melody of three beats per bar.
// In the melody, 0 holds the previous note. Everything is in C major, so a hit
// plays a note that fits the tune.
export const BEAT = 0.56;

export const CHORDS: Record<string, { bass: number; triad: number[] }> = {
  C: { bass: 48, triad: [60, 64, 67] },
  Am: { bass: 45, triad: [57, 60, 64] },
  F: { bass: 41, triad: [53, 57, 60] },
  G: { bass: 43, triad: [55, 59, 62] },
};
export const PROGRESSION = [
  "C",
  "C",
  "Am",
  "Am",
  "F",
  "F",
  "G",
  "G",
  "C",
  "C",
  "Am",
  "Am",
  "F",
  "G",
  "C",
  "C",
];
// prettier-ignore
export const MELODY = [
  76, 76, 79,  84, 0, 83,  81, 0, 76,  72, 0, 0,
  77, 77, 81,  84, 0, 81,  79, 0, 74,  71, 0, 0,
  76, 76, 79,  84, 0, 88,  86, 84, 81, 76, 0, 0,
  77, 81, 84,  83, 0, 86,  84, 0, 79,  72, 0, 0,
];
// C major pentatonic from C5: each hit in a streak plays the next step.
export const STREAK_SCALE = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93];

export const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
