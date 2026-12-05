import type { Flavour } from "./tuning";
import { wrapPitchClass } from "./tuning";

/** Semitones above the tonic of scale degree `d` (any integer, wraps octaves). */
function degreeOffset(f: Flavour, d: number): number {
  const oct = Math.floor(d / 7);
  return f.mode[((d % 7) + 7) % 7]! + 12 * oct;
}

/** Pitch classes (0–11, absolute) of the chord built on scale degree `d`: root first. */
export function chordPcs(f: Flavour, d: number): number[] {
  const steps = f.sevenths ? [0, 2, 4, 6] : [0, 2, 4];
  return steps.map((k) => wrapPitchClass(f.tonic + degreeOffset(f, d + k)));
}

/** Bass note for a chord root: the nearest one to the tonic, a fourth below to a fifth above. */
export function bassRoot(f: Flavour, d: number): number {
  const pc = wrapPitchClass(f.tonic + degreeOffset(f, d));
  for (let m = f.tonic - 5; m <= f.tonic + 7; m++)
    if (wrapPitchClass(m) === pc) return m;
  return f.tonic;
}

/**
 * Voice a four-voice chord in [lo, hi] as close as possible to the previous
 * voicing (smooth voice leading). Triads double the root. Adjacent voices
 * stay at least a whole tone apart (a minor third at the bottom), no two
 * voices clash a minor second / ninth apart, the span stays within 19
 * semitones, and the seventh never sits in the bass. Root position is
 * preferred, then the third, then the fifth; the first voicing centres in
 * the range.
 */
export function voiceLead(
  prev: readonly number[] | null,
  pcs: readonly number[],
  lo: number,
  hi: number,
): number[] {
  const want = pcs.length >= 4 ? pcs.slice(0, 4) : [...pcs, pcs[0]!];
  const cands = want.map((pc) => {
    const out: number[] = [];
    for (let m = lo; m <= hi; m++) if (wrapPitchClass(m) === pc) out.push(m);
    return out;
  });
  /** Penalty for each chord member in the bass (seventh: not allowed). */
  const bassCost = new Map<number, number>([
    [pcs[0]!, 0],
    [pcs[1]!, 2],
    [pcs[2]!, 3],
  ]);
  const centre = (lo + hi) / 2;
  let best: number[] | null = null;
  let bestCost = Infinity;
  const pick: number[] = [];
  const walk = (i: number): void => {
    if (i === want.length) {
      const v = [...pick].sort((a, b) => a - b);
      const bc = bassCost.get(wrapPitchClass(v[0]!));
      if (bc === undefined) return;
      if (v[v.length - 1]! - v[0]! > 19) return;
      if (v[0]! < 57 && v[1]! - v[0]! < 3) return;
      for (let k = 1; k < v.length; k++) if (v[k]! - v[k - 1]! < 2) return;
      for (let a = 0; a < v.length; a++)
        for (let b = a + 1; b < v.length; b++)
          if ((v[b]! - v[a]!) % 12 === 1) return;
      let cost: number;
      if (prev && prev.length === v.length) {
        cost = bc;
        for (let k = 0; k < v.length; k++) cost += Math.abs(v[k]! - prev[k]!);
      } else
        cost =
          2 * Math.abs(v.reduce((a, b) => a + b, 0) / v.length - centre) +
          3 * bc;
      if (cost < bestCost) {
        bestCost = cost;
        best = v;
      }
      return;
    }
    for (const m of cands[i]!) {
      pick.push(m);
      walk(i + 1);
      pick.pop();
    }
  };
  walk(0);
  return (
    best ??
    want
      .map((pc, i) => lo + wrapPitchClass(pc - lo) + (i >= 2 ? 12 : 0))
      .sort((a, b) => a - b)
  );
}
