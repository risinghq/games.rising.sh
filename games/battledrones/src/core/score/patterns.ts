import { clamp01, smoothstep } from "../ease";
import type { MusicLayer, MusicMode, Groove, Flavour } from "./tuning";
import { wrapPitchClass } from "./tuning";

const pat = (s: string): number[] =>
  [...s].map((c) => (c === "X" ? 1 : c === "x" ? 0.65 : c === "o" ? 0.35 : 0));

export type DrumVoice =
  | "kick"
  | "snare"
  | "hat"
  | "open"
  | "tak"
  | "dhum"
  | "tom"
  | "crash";

/** One bar of drums: a velocity (0 = rest) per step for each voice. */
export type DrumBar = Partial<Record<DrumVoice, number[]>>;

/** The drum bar for `level` 1 (a fight) or 2 (a big one); every fourth bar of a big fight ends in a fill. */
export function drumBar(f: Flavour, level: 1 | 2, bar: number): DrumBar {
  const fill = level === 2 && bar % 4 === 3;
  const d = f.drums;
  if (d.halfTime)
    return level === 1
      ? {
          kick: pat("X..............."),
          snare: pat("........X......."),
          hat: pat("x...o...x...o..."),
        }
      : {
          kick: pat("X.........x....."),
          snare: pat(fill ? "........X...x.xX" : "........X......."),
          hat: pat("x.o.x.o.x.o.x.o."),
          open: pat("..............x."),
        };
  const bar1: DrumBar = {
    kick: pat("X.......X.x....."),
    snare: pat("....X.......X..."),
    hat: pat("x.o.x.o.x.o.x.o."),
  };
  const bar2: DrumBar = {
    kick: pat("X..x....X.x..x.."),
    snare: pat(fill ? "....X.......XxXX" : "....X.......X..o"),
    hat: pat(fill ? "xoxoXoxoxoxo...." : "xoxoXoxoxoxoXoxo"),
    open: pat(fill ? "................" : "..............x."),
  };
  const out = level === 1 ? bar1 : bar2;
  if (d.tabla) {
    out.tak = pat(level === 1 ? "..x..x.x..x..x.x" : ".xx.xx.x.xx.xxox");
    out.dhum = pat("X.....x....X....");
    if (level === 1) {
      out.kick = pat("X.......X.......");
      out.snare = pat("............X...");
    }
  }
  if (d.toms) {
    out.kick = pat(level === 1 ? "X.....x.X......." : "X.xX..x.X.x...x.");
    out.tom = pat(
      fill
        ? "............xxXX"
        : level === 2
          ? "..............xx"
          : "................",
    );
  }
  return out;
}

export interface BassHit {
  step: number;
  /** Semitones above the chord's bass root. */
  interval: number;
  len: number;
  vel: number;
}

const GROOVES: Record<Groove, [string, string]> = {
  // R root, F fifth, O octave; capitals accented
  pulse: ["R.r.r.r.R.r.r.O.", "R.rr.r.rR.r.rO.F"],
  tresillo: ["R..r..r.R..r..F.", "R.rr.rr.R.rr.FO."],
  chug: ["R.r.rr.rR.r.rr.F", "Rrr.rrr.Rrr.rrOF"],
  glide: ["R.......F.......", "R...r...F...r..."],
  calypso: ["R..r..F.R.r.O.F.", "R.rR.rF.R.rrO.Fr"],
};

/** One bar of bass for the biome's groove; `level` 2 drives harder. */
export function bassBar(f: Flavour, level: 1 | 2): BassHit[] {
  const s = GROOVES[f.bass.groove][level - 1]!;
  const hits: BassHit[] = [];
  const at = [...s].map((c, i) => [c, i] as const).filter(([c]) => c !== ".");
  at.forEach(([c, i], k) => {
    const next = k + 1 < at.length ? at[k + 1]![1] : 16;
    const lc = c.toLowerCase();
    hits.push({
      step: i,
      interval: lc === "f" ? 7 : lc === "o" ? 12 : 0,
      len: Math.min(next - i, f.bass.groove === "glide" ? 8 : 3),
      vel: c === c.toUpperCase() ? 1 : 0.7,
    });
  });
  return hits;
}

/**
 * Arpeggio notes for one bar of 16ths: up and down the voicing an octave
 * above the pad. The alarm swaps the fifth for a tritone over the root.
 */
export function arpBar(
  voicing: readonly number[],
  rootPc: number,
  alarm: boolean,
): number[] {
  let tones = voicing.map((m) => m + 12);
  if (alarm) {
    const root = tones.find((m) => wrapPitchClass(m) === rootPc) ?? tones[0]!;
    tones = [root, root + 3, root + 6, root + 12];
  }
  tones = tones.map((m) => (m > 96 ? m - 12 : m)).sort((a, b) => a - b);
  const top = tones[0]! + 12 <= 96 ? tones[0]! + 12 : tones[tones.length - 1]!;
  const ring = [...tones, top];
  const order = [0, 1, 2, 3, 4, 3, 2, 1];
  return Array.from({ length: 16 }, (_, i) => ring[order[i % 8]!]!);
}

// -------------------------------------------------------------- layers ---

/** Target level (0–1) of each layer for the current mode and battle intensity. */
export function layerTargets(
  mode: MusicMode,
  intensity: number,
  alarm: boolean,
): Record<MusicLayer, number> {
  if (mode === "menu")
    return { pad: 1, bell: 0.75, bass: 0, drums: 0, arp: 0.45 };
  if (mode === "end") return { pad: 1, bell: 0.6, bass: 0, drums: 0, arp: 0 };
  const i = clamp01(intensity);
  return {
    pad: 1 - 0.15 * smoothstep(0.5, 1, i),
    // the calm melody steps aside as the fight takes over
    bell: 1 - smoothstep(0.3, 0.55, i),
    bass: smoothstep(0.15, 0.35, i),
    drums: smoothstep(0.42, 0.6, i),
    arp: Math.max(smoothstep(0.72, 0.9, i), alarm ? 0.85 : 0),
  };
}
