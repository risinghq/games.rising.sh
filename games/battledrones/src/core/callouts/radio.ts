/**
 * The radio's delivery: what a line is (RadioLine), and when the announcer
 * says it (RadioQueue: priority, a minimum gap, stale lines dropped).
 * Times here are render seconds. announcer.ts does the talking.
 */
import type { AnnounceTone } from "../announce";

/** A line for the radio announcer. */
export interface RadioLine {
  /** Kind of line (dedupe, cooldown and debug key), e.g. "hq-attack". */
  key: string;
  /** What is said (and captioned). */
  text: string;
  /** 0 = critical … 3 = flavour. */
  priority: number;
  tone: AnnounceTone;
  /** Where it happened (tiles): tapping the caption jumps there. */
  x?: number;
  y?: number;
  /**
   * Show a small radio caption when it is delivered. False when a toast or
   * banner already shows the same news (no text spam), true when the radio
   * is the only place it appears.
   */
  caption: boolean;
  /**
   * Drop the line if it has waited this long (render seconds) — for warnings
   * that are useless once the moment has passed. Default RADIO.staleS.
   */
  staleS?: number;
}

/** Outside cues the HUD and input can send the radio. */
export type RadioCueKey = "no-scrap" | "cant-build";

export const RADIO = {
  /** Minimum time between the starts of two lines (render seconds). */
  gapS: 2.5,
  /** Lines waiting longer than this are dropped (critical ones get longer). */
  staleS: 3,
  staleCriticalS: 6,
  /** Waiting lines kept at most. */
  cap: 2,
  /**
   * Chatter budget: routine lines (priority ≥ 2) are dropped once this many
   * lines went out inside the window; warnings (0–1) always get through.
   */
  budget: { windowS: 30, max: 3 },
} as const;

/**
 * The announcer's waiting list: most important first, at least RADIO.gapS
 * between lines, stale lines dropped, a line already waiting is refreshed
 * rather than repeated.
 */
export class RadioQueue {
  private items: { line: RadioLine; at: number }[] = [];
  private lastStart = -Infinity;
  private starts: number[] = [];

  get size(): number {
    return this.items.length;
  }

  push(line: RadioLine, now: number): void {
    const same = this.items.find((i) => i.line.key === line.key);
    if (same) {
      same.line = line;
      same.at = now;
      return;
    }
    this.items.push({ line, at: now });
    while (this.items.length > RADIO.cap) {
      // overflow: lose the least important line, the oldest of those first
      let worst = 0;
      for (let i = 1; i < this.items.length; i++) {
        const a = this.items[i]!;
        const b = this.items[worst]!;
        if (
          a.line.priority > b.line.priority ||
          (a.line.priority === b.line.priority && a.at < b.at)
        )
          worst = i;
      }
      this.items.splice(worst, 1);
    }
  }

  /** The line to deliver now, if any: none while `busy` or inside the gap (unless `ignoreGap`). */
  next(now: number, busy = false, ignoreGap = false): RadioLine | null {
    this.items = this.items.filter(
      (i) =>
        now - i.at <=
        (i.line.staleS ??
          (i.line.priority === 0 ? RADIO.staleCriticalS : RADIO.staleS)),
    );
    if (
      busy ||
      this.items.length === 0 ||
      (!ignoreGap && now - this.lastStart < RADIO.gapS)
    )
      return null;
    while (this.starts.length && now - this.starts[0]! > RADIO.budget.windowS)
      this.starts.shift();
    const spent = this.starts.length >= RADIO.budget.max;
    if (spent) this.items = this.items.filter((i) => i.line.priority < 2);
    let best = -1;
    for (let i = 0; i < this.items.length; i++) {
      const a = this.items[i]!;
      const b = best >= 0 ? this.items[best]! : null;
      if (
        !b ||
        a.line.priority < b.line.priority ||
        (a.line.priority === b.line.priority && a.at < b.at)
      )
        best = i;
    }
    if (best < 0) return null;
    this.lastStart = now;
    this.starts.push(now);
    return this.items.splice(best, 1)[0]!.line;
  }

  /** Forget everything waiting (the match ended). */
  clear(): void {
    this.items = [];
  }
}

/** The match's last word (victory, defeat, or a draw): the announcer clears the queue for it and then falls silent. */
export const isEndLine = (line: Pick<RadioLine, "key">): boolean =>
  line.key === "victory" || line.key === "defeat" || line.key === "draw";

/**
 * Make banner text speakable: drop emoji and symbols, turn SHOUTED banner
 * text into a sentence (keeping acronyms like HQ), end with punctuation.
 */
export function speakable(text: string): string {
  let s = text
    .replace(/[^\p{L}\p{N}\s.,!?'’:-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const letters = s.replace(/[^\p{L}]/gu, "");
  if (letters.length >= 4 && letters === letters.toUpperCase()) {
    s = s.toLowerCase().replace(/^\p{L}/u, (c) => c.toUpperCase());
    s = s.replace(/\b(hq|sam|emp|ai|mvp)\b/g, (m) => m.toUpperCase());
  }
  return s;
}
