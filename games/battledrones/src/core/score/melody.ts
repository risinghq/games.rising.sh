import type { Flavour } from "./tuning";
import { wrapPitchClass } from "./tuning";
import { chordPcs } from "./harmony";

export interface MelodyNote {
  /** Step within the two-bar phrase (0–31). */
  step: number;
  /** Length in steps. */
  len: number;
  midi: number;
  vel: number;
}

export const bellRange = (f: Flavour): [number, number] => [
  f.tonic + 24,
  f.tonic + 43,
];

function scaleNotes(f: Flavour, lo: number, hi: number): number[] {
  const pcs = new Set(f.mode.map((o) => wrapPitchClass(f.tonic + o)));
  const out: number[] = [];
  for (let m = lo; m <= hi; m++) if (pcs.has(wrapPitchClass(m))) out.push(m);
  return out;
}

function nearest(list: readonly number[], m: number, bias = 0): number {
  let best = list[0]!;
  let bd = Infinity;
  for (const n of list) {
    // a small bias breaks ties toward the direction of travel
    const d =
      Math.abs(n - m) -
      (bias !== 0 && Math.sign(n - m) === Math.sign(bias) ? 0.25 : 0);
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return best;
}

/**
 * One two-bar melody phrase over the chord on degree `d`: the biome's motif
 * walked through the scale, strong beats landing on chord tones. Odd
 * phrases answer the even ones and resolve to the chord's root or fifth.
 */
export function phrase(
  f: Flavour,
  d: number,
  index: number,
  prev: number | null,
  rand: () => number,
): MelodyNote[] {
  const [lo, hi] = bellRange(f);
  const scale = scaleNotes(f, lo, hi);
  const pcs = chordPcs(f, d);
  const chordTones = scale.filter((m) => pcs.includes(wrapPitchClass(m)));
  const cadence = chordTones.filter(
    (m) => wrapPitchClass(m) === pcs[0] || wrapPitchClass(m) === pcs[2],
  );
  let cur = nearest(chordTones, prev ?? (lo + hi) / 2);
  const out: MelodyNote[] = [];
  f.motif.forEach(([step, len, move], i) => {
    if (i > 0) {
      let mv = move;
      // a little variation, but never a stalled repeat
      if (rand() < 0.22) {
        const v = mv + (rand() < 0.5 ? -1 : 1);
        if (v !== 0) mv = v;
      }
      if (index % 2 === 1 && i === 1) mv = -mv; // the answer turns the contour around
      const idx = scale.indexOf(nearest(scale, cur));
      // bounce off the edges of the range rather than leaping an octave
      if (idx + mv < 0 || idx + mv >= scale.length) mv = -mv;
      const prevNote = cur;
      cur = scale[Math.max(0, Math.min(scale.length - 1, idx + mv))]!;
      const strong = step % 8 === 0;
      const last = i === f.motif.length - 1;
      const target =
        last && index % 2 === 1 ? cadence : strong ? chordTones : null;
      if (target) {
        // land on a chord tone, still moving the way the motif goes
        const ahead =
          mv === 0
            ? target
            : target.filter((m) => Math.sign(m - prevNote) === Math.sign(mv));
        cur = nearest(ahead.length ? ahead : target, cur, mv);
      }
    }
    out.push({ step, len, midi: cur, vel: step % 8 === 0 ? 1 : 0.72 });
  });
  return out;
}

/** The calm melody plays two phrases (call and answer), then rests for two. */
export const melodyPlays = (phraseIndex: number): boolean =>
  phraseIndex % 4 < 2;
