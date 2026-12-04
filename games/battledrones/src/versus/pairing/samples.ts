/** The median of xs (the mean of the middle two for an even count); null for none. */
export const median = (xs: readonly number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Append x to xs, dropping the oldest past `kept`. */
export const pushKept = (xs: number[], x: number, kept: number): void => {
  xs.push(x);
  if (xs.length > kept) xs.shift();
};
