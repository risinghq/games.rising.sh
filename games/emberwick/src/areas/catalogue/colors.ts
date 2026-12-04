// ---- colour words and hex ------------------------------------------------------------------------

const HEX_DIGITS = 6;

export const AC_NAMES: Record<string, string> = {
  white: "#f2ece0",
  black: "#1e1a16",
  red: "#b83a30",
  green: "#4a7a3a",
  blue: "#3a5a8a",
  yellow: "#e0b44a",
  brown: "#7b5233",
  grey: "#8a8a84",
  gray: "#8a8a84",
  purple: "#6a3a7a",
  orange: "#d8661c",
  pink: "#e08aa8",
  gold: "#e0b44a",
  cream: "#ebe1ca",
  teal: "#2f6a6a",
  navy: "#24304a",
  maroon: "#6b2a2a",
};

// "#rrggbb" to a number; a number passes through.
export const hexc = (v: string | number): number =>
  typeof v === "number" ? v : parseInt(String(v).slice(1), 16);
export const fmtc = (n: number): string =>
  "#" + (n >>> 0).toString(16).padStart(HEX_DIGITS, "0").slice(-HEX_DIGITS);
