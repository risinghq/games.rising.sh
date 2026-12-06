import type { Faction, World } from "../../sim/types";
import { SIDE_NAME, iconUrl } from "../../core/side-style";
import { isMulti, sidesOf } from "../../sim/sides";
import type { ReportOpts } from "./types";

/** A portrait in its side's paint (the red, green and purple ones are shot from those models). */
export const icon = iconUrl;

export const short = (n: number) =>
  n >= 10000
    ? `${Math.round(n / 1000)}k`
    : n >= 1000
      ? `${(n / 1000).toFixed(1)}k`
      : String(Math.round(n));

export const sideName = (f: Faction, ctx: ReportOpts) =>
  ctx.spectator
    ? SIDE_NAME[f]
    : f === ctx.pov
      ? "You"
      : isMulti(ctx.world)
        ? SIDE_NAME[f]
        : ctx.opponent
          ? "Friend"
          : "Enemy";

/**
 * A free-for-all's finishing order: the winner first, then the sides knocked
 * out, last out first (World.out); sides still in at an undecided end share
 * the places after the winner's.
 */
export function placings(w: World): { faction: Faction; place: number }[] {
  const out = [...(w.out ?? [])].reverse().map((o) => o.faction);
  const left = sidesOf(w).filter((f) => !out.includes(f));
  const won = w.winner && w.winner !== "draw" ? [w.winner] : [];
  const rest = left.filter((f) => !won.includes(f));
  const rows: { faction: Faction; place: number }[] = [];
  for (const f of won) rows.push({ faction: f, place: 1 });
  for (const f of rest) rows.push({ faction: f, place: won.length + 1 });
  out.forEach((f, i) =>
    rows.push({ faction: f, place: won.length + rest.length + i + 1 }),
  );
  return rows;
}

export const ordinal = (n: number) =>
  `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

// ---------------------------------------------------------------- chart ---

export const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!,
  );

// ----------------------------------------------------------------- show ---
