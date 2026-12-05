export type AudioChannel = "sfx" | "music" | "voice";

/** Player audio settings: a master mute plus one switch per bus. */
export interface AudioSettings {
  muted: boolean;
  music: boolean;
  sfx: boolean;
  voice: boolean;
  /** The announcer speaks (speechSynthesis); off = "chirps only": unit voices and radio codes, no words. */
  speech: boolean;
}

export const AUDIO_SETTINGS_KEY = "battledrones.audio";
/** Pre-music builds stored only a master mute flag here. */
export const LEGACY_MUTE_KEY = "battledrones.muted";

/** Parse stored settings (tolerating junk), falling back to the legacy mute flag. */
export function parseAudioSettings(
  raw: string | null,
  legacyMuted: string | null = null,
): AudioSettings {
  const s: AudioSettings = {
    muted: legacyMuted === "1",
    music: true,
    sfx: true,
    voice: true,
    speech: true,
  };
  if (!raw) return s;
  try {
    const o = JSON.parse(raw) as Partial<
      Record<keyof AudioSettings, unknown>
    > | null;
    if (o && typeof o === "object")
      for (const k of ["muted", "music", "sfx", "voice", "speech"] as const)
        if (typeof o[k] === "boolean") s[k] = o[k];
  } catch {
    /* corrupt entry: defaults */
  }
  return s;
}

export const MASTER_GAIN = 0.55;
/** Bus levels under the master: music ships at 60% so it sits under the battle. */
export const BUS_GAIN: Record<AudioChannel, number> = {
  sfx: 1,
  music: 0.6,
  voice: 1,
};
