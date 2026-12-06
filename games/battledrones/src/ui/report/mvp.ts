import { UNITS } from "../../sim/balance";
import type { Faction, World } from "../../sim/types";
import { fmtTime, type HeroRec } from "../../core/chronicle";
import { callsignOf, killsLabel, stars } from "../../core/heroes";
import { SIDE_NAME } from "../../core/side-style";
import { isMulti, rivalsOf } from "../../sim/sides";
import { icon } from "./format";

/** One unit card: icon, callsign, rank, kills, fate. */
export function mvpCard(
  w: World,
  h: HeroRec,
  tag: string,
  cls: string,
): string {
  const name = callsignOf(w, h);
  const fate = h.alive
    ? `<span class="fate alive">Survived</span>`
    : `<span class="fate fell">✝ Fell at ${fmtTime(h.diedAt ?? 0)}</span>`;
  return `<div class="mvp ${h.faction} ${cls}">
    <span class="mvp-tag">${tag}</span>
    <img src="${icon(h.kind, h.faction)}" alt="" draggable="false"/>
    <div class="mvp-t"><b>${h.rank > 0 ? `<span class="rank">${stars(h.rank)}</span> ` : ""}${name}</b>
      <span>${UNITS[h.kind].name} · ${killsLabel(h.kills)}</span>${fate}</div>
  </div>`;
}

/** The MVP row (also used by the Last Stand end screen). */
export function mvpRowHtml(
  w: World,
  mvp: Record<Faction, HeroRec | null>,
  pov: Faction,
  spectator: boolean,
): string | null {
  if (isMulti(w)) {
    // a free-for-all: yours (a spectator: the winner's) and the best of everyone else's
    const me: Faction = spectator
      ? w.winner && w.winner !== "draw"
        ? w.winner
        : "blue"
      : pov;
    const best = rivalsOf(w, me)
      .map((f) => mvp[f])
      .filter((h): h is HeroRec => !!h)
      .sort((a, b) => b.kills - a.kills || b.rank - a.rank)[0];
    const cards: string[] = [];
    const mine = mvp[me];
    if (mine)
      cards.push(
        mvpCard(
          w,
          mine,
          spectator ? `${SIDE_NAME[me]} MVP` : "Your MVP",
          "main",
        ),
      );
    if (best)
      cards.push(
        mvpCard(
          w,
          best,
          `${SIDE_NAME[best.faction]}'s ace`,
          spectator ? "main" : "minor",
        ),
      );
    return cards.length
      ? `<div class="aar-mvps">${cards.join("")}</div>`
      : null;
  }
  const me = spectator ? "blue" : pov;
  const them: Faction = me === "blue" ? "red" : "blue";
  const cards: string[] = [];
  const mine = mvp[me];
  const theirs = mvp[them];
  if (mine)
    cards.push(mvpCard(w, mine, spectator ? "Blue MVP" : "Your MVP", "main"));
  if (theirs)
    cards.push(
      mvpCard(
        w,
        theirs,
        spectator ? "Red MVP" : "Their ace",
        spectator ? "main" : "minor",
      ),
    );
  return cards.length ? `<div class="aar-mvps">${cards.join("")}</div>` : null;
}
