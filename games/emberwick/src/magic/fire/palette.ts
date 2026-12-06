// Flame colours and light tints by fire kind.
export const FIRE_COL: Record<string, number[]> = {
  hearth: [0xff8a2a, 0xffb347, 0xff6a1a],
  forge: [0xffd890, 0xfff0c0, 0xffb060],
  candle: [0xffe8b0, 0xfff4d8, 0xffd890],
  ghost: [0x5aa8f8, 0xa8d8ff, 0x3a88e0],
  gloam: [0xb08aff, 0xe0d0ff, 0x8a6aff],
  wisp: [0x7affa0, 0xd0ffd8, 0x4ae880],
  wayfire: [0xff9a3a, 0xffc060, 0xff7a2a],
  beacon: [0xff8a2a, 0xffc04a, 0xff5a1a],
};
export const FIRE_LIGHT: Record<string, number> = {
  hearth: 0xff8c3c,
  forge: 0xffa060,
  candle: 0xffcf8a,
  ghost: 0x8ac8ff,
  gloam: 0xa080ff,
  wisp: 0x6aff9a,
  wayfire: 0xff9a4a,
  beacon: 0xff8a3a,
};
