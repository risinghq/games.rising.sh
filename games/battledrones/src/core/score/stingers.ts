import type { Announcement } from "../announce";
import type { Flavour } from "./tuning";
import { wrapPitchClass } from "./tuning";

/** The stingers: the finale's victory, defeat or draw (Robot Love), and the announced big moments. */
export type StingerKind =
  | "victory"
  | "defeat"
  | "draw"
  | "epic"
  | "bad"
  | "good"
  | "first-blood";

/**
 * Which stinger an announcement earns (music.ts plays it at the next beat),
 * or null. Only lines at priority 2 or better get one: first blood its own,
 * 'epic' a rising call (an enemy Goliath or HQ destroyed), 'bad' a warning
 * stab (an enemy Goliath on the field, our HQ fallen), and 'good' only when
 * it is important. Kind-agnostic on purpose: a feature's banner tone and
 * priority are its music cue.
 */
export function stingerFor(a: Announcement): StingerKind | null {
  const p = a.priority ?? 2;
  if (p > 2) return null;
  if (/first.?blood/i.test(a.key)) return "first-blood";
  if (a.tone === "epic") return "epic";
  if (a.tone === "bad") return "bad";
  return a.tone === "good" && p <= 1 ? "good" : null;
}

export interface StingerNote {
  /** Start, in beats after the stinger's downbeat. */
  beat: number;
  /** Length in beats. */
  len: number;
  midi: number[];
  voice: "brass" | "lead" | "bell" | "tom" | "crash" | "swell";
  vel: number;
}

/** The notes of a stinger, in the flavour's key (`root` = current chord root pitch class). */
export function stinger(
  kind: StingerKind,
  f: Flavour,
  root: number,
): StingerNote[] {
  const t = f.tonic + 24; // brass register around the tonic, two octaves up
  const triad = (r: number, major = true) => [r, r + (major ? 4 : 3), r + 7];
  const r = t + wrapPitchClass(root - f.tonic); // current chord root in the brass register
  const rr = r > t + 7 ? r - 12 : r;
  switch (kind) {
    case "victory": // I – IV – V – I fanfare in the tonic major
      return [
        { beat: 0, len: 0.42, midi: triad(t), voice: "brass", vel: 0.85 },
        { beat: 0, len: 0.5, midi: [t - 24], voice: "tom", vel: 0.9 },
        { beat: 0.5, len: 0.42, midi: triad(t + 5), voice: "brass", vel: 0.85 },
        { beat: 1, len: 0.9, midi: triad(t + 7), voice: "brass", vel: 0.95 },
        { beat: 1, len: 0.5, midi: [t - 24], voice: "tom", vel: 0.9 },
        { beat: 1, len: 1, midi: [], voice: "swell", vel: 0.6 },
        {
          beat: 2,
          len: 4,
          midi: [...triad(t), t + 12, t - 12],
          voice: "brass",
          vel: 1,
        },
        { beat: 2, len: 3, midi: [], voice: "crash", vel: 1 },
        { beat: 2, len: 0.5, midi: [t - 24], voice: "tom", vel: 1 },
        {
          beat: 2.5,
          len: 3.5,
          midi: [t + 19, t + 24, t + 28, t + 31],
          voice: "bell",
          vel: 0.6,
        },
      ];
    case "defeat": // a descending minor lament over a low tom
      return [
        { beat: 0, len: 1, midi: [t + 7], voice: "lead", vel: 0.8 },
        { beat: 0, len: 0.6, midi: [t - 24], voice: "tom", vel: 0.8 },
        { beat: 1, len: 1, midi: [t + 5], voice: "lead", vel: 0.75 },
        { beat: 2, len: 1, midi: [t + 3], voice: "lead", vel: 0.75 },
        { beat: 3, len: 1, midi: [t + 2], voice: "lead", vel: 0.7 },
        { beat: 4, len: 4, midi: [t], voice: "lead", vel: 0.8 },
        {
          beat: 4,
          len: 4,
          midi: [t - 12, t - 5, t + 3 - 12],
          voice: "brass",
          vel: 0.45,
        },
        { beat: 4, len: 0.8, midi: [t - 24], voice: "tom", vel: 0.9 },
      ];
    case "draw": // nobody won (Robot Love): bells rising sweetly over a soft held sixth chord; no fanfare, no lament, no drums
      return [
        { beat: 0, len: 1.5, midi: [], voice: "swell", vel: 0.3 },
        { beat: 0, len: 0.9, midi: [t + 16], voice: "bell", vel: 0.5 },
        { beat: 0.75, len: 0.9, midi: [t + 19], voice: "bell", vel: 0.5 },
        { beat: 1.5, len: 0.9, midi: [t + 21], voice: "bell", vel: 0.55 },
        {
          beat: 2.25,
          len: 4,
          midi: [t, t + 4, t + 9],
          voice: "brass",
          vel: 0.35,
        },
        { beat: 2.25, len: 3, midi: [t + 24, t + 28], voice: "bell", vel: 0.6 },
      ];
    case "epic": // a rising three-note call over a cymbal swell
      return [
        { beat: 0, len: 1, midi: [], voice: "swell", vel: 0.5 },
        { beat: 0, len: 0.45, midi: [rr], voice: "brass", vel: 0.7 },
        { beat: 0.5, len: 0.45, midi: [rr + 7], voice: "brass", vel: 0.75 },
        {
          beat: 1,
          len: 2.2,
          midi: [rr + 12, rr + 7, rr],
          voice: "brass",
          vel: 0.9,
        },
        { beat: 1, len: 2.2, midi: [rr + 24], voice: "bell", vel: 0.6 },
        { beat: 1, len: 2, midi: [], voice: "crash", vel: 0.7 },
        { beat: 1, len: 0.5, midi: [t - 24], voice: "tom", vel: 0.8 },
      ];
    case "bad": // two low stabs a semitone apart: trouble
      return [
        { beat: 0, len: 0.7, midi: [t - 12, t - 5], voice: "brass", vel: 0.8 },
        { beat: 0, len: 0.5, midi: [t - 24], voice: "tom", vel: 0.9 },
        { beat: 1, len: 1.4, midi: [t - 11, t - 4], voice: "brass", vel: 0.85 },
        { beat: 1, len: 0.5, midi: [t - 23], voice: "tom", vel: 0.9 },
        { beat: 1.5, len: 0.4, midi: [t - 23], voice: "tom", vel: 0.6 },
      ];
    case "good": // a light lift: fifth to octave
      return [
        { beat: 0, len: 0.5, midi: [rr + 19], voice: "bell", vel: 0.55 },
        { beat: 0.5, len: 1.5, midi: [rr + 24], voice: "bell", vel: 0.6 },
      ];
    case "first-blood": // a tom hit under a short rising stab
      return [
        { beat: 0, len: 0.5, midi: [t - 24], voice: "tom", vel: 1 },
        {
          beat: 0,
          len: 0.4,
          midi: [rr - 12, rr - 5],
          voice: "brass",
          vel: 0.7,
        },
        { beat: 0.5, len: 1.2, midi: [rr - 5, rr], voice: "brass", vel: 0.75 },
      ];
  }
}
