// The player's settings: the shape the UI stores and the renderer reads.
// hurryQuiet: quiet growing days run at 2x (off by default, rulings R10); simpleGestures: close-ups take taps instead of
// drags and rubs (track E)
export const DEFAULT_SETTINGS = {
  sound: true,
  haptics: true,
  captions: false,
  reduceMotion: false,
  autoSlowCreaks: true,
  relaxedRegister: false,
  textScale: 1,
  hurryQuiet: false,
  simpleGestures: false,
};

export type Settings = typeof DEFAULT_SETTINGS;
export type SettingKey = keyof Settings;
