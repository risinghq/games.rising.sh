import type { Faction, PerSide } from "../../sim/types";
import { otherSide as other } from "../../sim/sides";
import type { Sample } from "./records";

export interface Turn {
  t: number;
  /** The side that took the lead. */
  leader: Faction;
  /** Seconds the new lead held (to the end of the samples at most). */
  held: number;
  /** Did it hold to the end? */
  toEnd: boolean;
  army: PerSide<number>;
}

/** Who leads on army value at a sample: null when it's too close to call. */
export function leaderAt(s: Sample): Faction | null {
  const diff = s.army.blue - s.army.red;
  const margin = Math.max(120, 0.12 * Math.max(s.army.blue, s.army.red));
  return Math.abs(diff) < margin ? null : diff > 0 ? "blue" : "red";
}

/**
 * Turning point: the last time the army-value lead passed to the other side
 * and stayed there (never trailing again) for at least `hold` seconds. A
 * brief swing that doesn't hold is noise, and the first established lead
 * isn't a turn.
 */
export function turningPoint(samples: Sample[], hold = 30): Turn | null {
  // runs of one side leading; too-close-to-call samples extend the run
  const runs: { leader: Faction; i0: number; i1: number }[] = [];
  samples.forEach((s, i) => {
    const l = leaderAt(s);
    const cur = runs[runs.length - 1];
    if (cur && (l === null || l === cur.leader)) cur.i1 = i;
    else if (l) runs.push({ leader: l, i0: i, i1: i });
  });
  let established: Faction | null = null;
  let found: Turn | null = null;
  runs.forEach((r, k) => {
    // a run lasts until the other side's next lead (or the end)
    const next = runs[k + 1];
    const endT = next ? samples[next.i0]!.t : samples[samples.length - 1]!.t;
    const held = endT - samples[r.i0]!.t;
    if (held < hold) return;
    if (established && established !== r.leader) {
      const s = samples[r.i0]!;
      found = {
        t: s.t,
        leader: r.leader,
        held,
        toEnd: !next,
        army: { ...s.army },
      };
    }
    established = r.leader;
  });
  return found;
}

/**
 * When a side pulled decisively away (≥ 1.5× and ≥ 400 ahead) and stayed
 * there to the end, for at least `hold` seconds — the story of a match whose
 * lead never changed hands.
 */
export function pulledAway(
  samples: Sample[],
  hold = 30,
): { t: number; leader: Faction; army: PerSide<number> } | null {
  if (samples.length < 2) return null;
  const decisive = (s: Sample, l: Faction) => {
    const a = s.army[l] ?? 0;
    const b = s.army[other(l)] ?? 0;
    return a >= 1.5 * b && a - b >= 400;
  };
  const last = samples[samples.length - 1]!;
  const l: Faction = last.army.blue >= last.army.red ? "blue" : "red";
  let i = samples.length;
  while (i > 0 && decisive(samples[i - 1]!, l)) i--;
  if (i >= samples.length || last.t - samples[i]!.t < hold) return null;
  return { t: samples[i]!.t, leader: l, army: { ...samples[i]!.army } };
}

/** Peak army value and when (for the stats table). */
export function peakArmy(samples: Sample[], f: Faction): number {
  return samples.reduce((m, s) => Math.max(m, s.army[f] ?? 0), 0);
}
