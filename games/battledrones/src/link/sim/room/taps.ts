/** A sparse impulse response: delays (samples) and gains. */
export interface Taps {
  d: Int32Array;
  g: Float64Array;
}

export function taps(list: [number, number][]): Taps {
  return {
    d: Int32Array.from(list, (x) => x[0]),
    g: Float64Array.from(list, (x) => x[1]),
  };
}
