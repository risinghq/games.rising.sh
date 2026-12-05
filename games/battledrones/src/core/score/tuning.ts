import type { Biome, PowerKind } from "../../sim/types";

export type Wave = "sine" | "square" | "sawtooth" | "triangle";
export type MusicLayer = "pad" | "bell" | "bass" | "drums" | "arp";
export const LAYERS: readonly MusicLayer[] = [
  "pad",
  "bell",
  "bass",
  "drums",
  "arp",
];
export type MusicMode = "menu" | "battle" | "end";

export const MUSIC = {
  battleBpm: 96,
  menuBpm: 80,
  stepsPerBar: 16,
  /** One chord per two bars: a four-chord progression loops every 8 bars. */
  stepsPerChord: 32,
  /** Pad voicing range (MIDI note numbers). */
  padLo: 50,
  padHi: 74,
  /** Intensity smoothing time constants (s): quick to swell, slow to settle. */
  attackS: 0.5,
  releaseS: 6,
  /** Audible shots (earshot-weighted) in this many sim seconds… */
  shotWindowS: 4,
  /** …this many of them is a full-on fight on its own. */
  shotsForFull: 32,
  /**
   * The base alarm needs a real attack: this many hits on our buildings
   * within alarmWindowS (a stray shot at a turret doesn't count). It then
   * holds (with +0.5 intensity) until buildingHitS after the last hit.
   */
  alarmHits: 3,
  alarmWindowS: 4,
  buildingHitS: 5,
  buildingHitBoost: 0.5,
  /** The alarm motif is a warning, not a soundtrack: it sounds this long per attack. */
  alarmMaxS: 15,
  /** Spectators see the whole map unfogged: a fight needs this many times the shots. */
  spectatorShotScale: 1.5,
  /** Own losses in this window add up to +0.25. */
  deathWindowS: 10,
  deathsForFull: 3,
  deathBoost: 0.25,
  /** Our units fought anywhere in this window: the bass pulse stays in. */
  contactS: 8,
  contactFloor: 0.3,
  /**
   * Calldowns are the loudest moments in a match: an impact adds this
   * (× its earshot) and fades out over strikeFadeS. A Sky Hammer counts at
   * least strikeHammerFloor wherever it lands (its boom carries) and in full
   * when it lands on or near our things.
   */
  strikeBoost: {
    barrage: 0.45,
    emp: 0.3,
    droppod: 0.3,
    hammer: 0.85,
  } as Record<PowerKind, number>,
  strikeFadeS: 6,
  strikeHammerFloor: 0.5,
  /** An enemy strike telegraphed onto our things lifts the tension before it lands. */
  telegraphBoost: 0.35,
  /** Last Stand: from a wave's warning until a little after it arrives, the bass pulse stays in. */
  waveFloor: 0.35,
  waveHoldS: 6,
  /** Drums go double-time / bass drives above these levels. */
  drumsDriveAt: 0.75,
  bassDriveAt: 0.6,
} as const;

const MODES = {
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygianDominant: [0, 1, 4, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
} as const;

export type BellKind = "pluck" | "oud" | "glass" | "marimba" | "pan";
export type Groove = "pulse" | "tresillo" | "chug" | "glide" | "calypso";

export interface Flavour {
  biome: Biome;
  /** MIDI note of the tonic in the bass register. */
  tonic: number;
  /** Semitone offsets of the seven modal degrees. */
  mode: readonly number[];
  /** Chord roots as scale-degree indices (0–6), one chord per two bars. */
  progression: readonly number[];
  /** Stack a seventh on each chord (lusher) rather than doubling the root. */
  sevenths: boolean;
  /** Pad: two detuned oscillators per voice through a lowpass. */
  pad: {
    a: Wave;
    b: Wave;
    bRatio: number;
    detune: number;
    cutoff: number;
    q: number;
  };
  bell: BellKind;
  arp: Wave;
  bass: { wave: Wave; cutoff: number; drive: number; groove: Groove };
  drums: { halfTime: boolean; tabla: boolean; toms: boolean };
  /** Melody motif over a two-bar phrase: [step, length in steps, scale-step move]. */
  motif: readonly (readonly [number, number, number])[];
}

export const FLAVOURS: Record<Biome, Flavour> = {
  // Riverlands / Proving Grounds: D dorian, Dm7 – Fmaj7 – Cmaj7 – G7, a
  // warm string pad and a plucked kalimba melody
  temperate: {
    biome: "temperate",
    tonic: 38,
    mode: MODES.dorian,
    progression: [0, 2, 6, 3],
    sevenths: true,
    pad: {
      a: "sawtooth",
      b: "triangle",
      bRatio: 1,
      detune: 7,
      cutoff: 950,
      q: 0.7,
    },
    bell: "pluck",
    arp: "triangle",
    bass: { wave: "square", cutoff: 680, drive: 0, groove: "pulse" },
    drums: { halfTime: false, tabla: false, toms: false },
    motif: [
      [0, 4, 0],
      [4, 2, 1],
      [6, 2, 1],
      [8, 6, -1],
      [14, 2, -1],
      [16, 4, 2],
      [20, 4, -1],
      [24, 8, -1],
    ],
  },
  // Dune Sea: E phrygian dominant, E – F – Am – Dm, a nasal pad, an oud-like
  // pluck, tresillo bass and tabla
  desert: {
    biome: "desert",
    tonic: 40,
    mode: MODES.phrygianDominant,
    progression: [0, 1, 3, 6],
    sevenths: false,
    pad: {
      a: "sawtooth",
      b: "sawtooth",
      bRatio: 1,
      detune: 9,
      cutoff: 1250,
      q: 2.2,
    },
    bell: "oud",
    arp: "square",
    bass: { wave: "sawtooth", cutoff: 720, drive: 0, groove: "tresillo" },
    drums: { halfTime: false, tabla: true, toms: false },
    motif: [
      [0, 3, 0],
      [3, 1, 1],
      [4, 2, -1],
      [6, 2, -1],
      [8, 8, 0],
      [18, 2, 2],
      [20, 2, -1],
      [22, 2, -1],
      [24, 8, -1],
    ],
  },
  // Frostbite: F lydian, Fmaj7 – G7 – Dm7 – Am7, a glassy octave pad, FM
  // bells and half-time drums
  arctic: {
    biome: "arctic",
    tonic: 41,
    mode: MODES.lydian,
    progression: [0, 1, 5, 2],
    sevenths: true,
    pad: {
      a: "sine",
      b: "triangle",
      bRatio: 2,
      detune: 5,
      cutoff: 2400,
      q: 0.5,
    },
    bell: "glass",
    arp: "sine",
    bass: { wave: "sawtooth", cutoff: 560, drive: 0, groove: "glide" },
    drums: { halfTime: true, tabla: false, toms: false },
    motif: [
      [0, 8, 0],
      [8, 4, 2],
      [12, 4, 1],
      [16, 12, -1],
      [28, 4, -2],
    ],
  },
  // Ashlands: C aeolian, Cm – Ab – Eb – Bb, a dark wide pad, marimba,
  // distorted chugging bass and toms
  volcanic: {
    biome: "volcanic",
    tonic: 36,
    mode: MODES.aeolian,
    progression: [0, 5, 2, 6],
    sevenths: false,
    pad: {
      a: "sawtooth",
      b: "sawtooth",
      bRatio: 1,
      detune: 14,
      cutoff: 650,
      q: 1.2,
    },
    bell: "marimba",
    arp: "sawtooth",
    bass: { wave: "sawtooth", cutoff: 300, drive: 0.55, groove: "chug" },
    drums: { halfTime: false, tabla: false, toms: true },
    motif: [
      [0, 6, 0],
      [6, 2, -1],
      [8, 8, -1],
      [16, 6, 2],
      [22, 2, 1],
      [24, 8, -2],
    ],
  },
  // Archipelago: G mixolydian, G – C – F – C, an island vamp: a reedy
  // melodica pad, steel pan, a calypso bass line
  tropical: {
    biome: "tropical",
    tonic: 43,
    mode: MODES.mixolydian,
    progression: [0, 3, 6, 3],
    sevenths: false,
    pad: {
      a: "square",
      b: "triangle",
      bRatio: 2,
      detune: 8,
      cutoff: 1700,
      q: 1.2,
    },
    bell: "pan",
    arp: "triangle",
    bass: { wave: "triangle", cutoff: 820, drive: 0, groove: "calypso" },
    drums: { halfTime: false, tabla: false, toms: false },
    motif: [
      [0, 3, 0],
      [3, 3, 1],
      [6, 2, 1],
      [8, 4, -1],
      [12, 2, -1],
      [14, 2, 2],
      [16, 6, 1],
      [22, 2, -1],
      [24, 8, -2],
    ],
  },
};

export const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
export const wrapPitchClass = (n: number) => ((n % 12) + 12) % 12;
