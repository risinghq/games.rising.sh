import type { Biome } from "../../sim/types";

/**
 * The income coin (audio.ts: E6 plus a fourth above) retuned into each
 * biome's key so a delivery streak climbs in harmony with the score: C or
 * Eb major pentatonic where the mode allows it; the phrygian-dominant
 * desert gets its own steps, chosen so both coin tones stay in the scale.
 */
export function coinKey(biome: Biome): {
  shift: number;
  steps: readonly number[];
} {
  switch (biome) {
    case "temperate": // D dorian = the C major collection
    case "arctic": // F lydian, likewise
    case "tropical": // G mixolydian, likewise
      return { shift: -4, steps: [0, 2, 4, 7, 9, 12] };
    case "volcanic": // C aeolian = the Eb major collection
      return { shift: -1, steps: [0, 2, 4, 7, 9, 12] };
    case "desert": // E phrygian dominant
      return { shift: 0, steps: [0, 5, 7, 8, 12] };
  }
}

/** Pitch ratio for the coin on a delivery streak, in the biome's key (caps at the octave). */
export function coinPitchIn(biome: Biome, streak: number): number {
  const k = coinKey(biome);
  const i = Math.max(0, Math.min(k.steps.length - 1, streak));
  return Math.pow(2, (k.shift + k.steps[i]!) / 12);
}
