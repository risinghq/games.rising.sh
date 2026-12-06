import type { Faction, World } from "../../sim/types";
import type { Chronicle, HeroRec, Moment } from "../../core/chronicle";

export interface ReportOpts {
  world: World;
  /** Who won, or "draw" (Robot Love: two enemy Goliaths fell in love, World.love); null: no result (a sound duel cut short, with `head`). */
  winner: Faction | "draw" | null;
  /** The local player's side (the report's point of view unless spectating). */
  pov: Faction;
  spectator: boolean;
  /** Match length in seconds. */
  secs: number;
  /** Spectator: every side's strategy name. */
  strategies: Partial<Record<Faction, string>> | null;
  enemy: { strategy: string; difficulty: string };
  onRematch(): void;
  onMenu(): void;
  /** Replace the VICTORY / DEFEAT headline (Ops: "OP COMPLETE", the op and its time). */
  head?: { title: string; cls: "win" | "lose"; sub: string };
  /** Extra buttons before Rematch (Ops: "Next op"), and Rematch's own label. */
  actions?: { id: string; label: string; cls?: string; on(): void }[];
  rematchLabel?: string;
  /** Extra buttons between Rematch and the menu (a sound duel: Save battle, Copy debug info). */
  after?: { id: string; label: string; cls?: string; on(): void }[];
  /** A sound duel: who the other side is ("your friend"), and how the phones were linked ("over sound"). */
  opponent?: string;
  via?: string;
  /** A four-player online battle: who played each side (a person's name, or the commander). */
  names?: Partial<Record<Faction, string>>;
}

export interface ReportContext extends ReportOpts {
  chronicle: Chronicle;
  won: boolean;
  mvp: Record<Faction, HeroRec | null>;
  moments: Moment[];
}

export interface ReportSection {
  id: string;
  /** Sort key: built-ins use head 0, chart 10, moments 20, MVP 30, stats 40, tip 50. */
  order: number;
  /** Which column in the two-column (landscape) layout. Default "right". */
  col?: "left" | "right";
  /** HTML for the section body, or null to skip it this match. */
  render(ctx: ReportContext): string | null;
  /** Wire up listeners after the section is in the DOM. */
  mount?(el: HTMLElement, ctx: ReportContext): void;
}
