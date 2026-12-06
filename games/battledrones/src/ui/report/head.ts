import { mapById } from "../../sim/maps";
import type { Faction } from "../../sim/types";
import { fmtTime } from "../../core/chronicle";
import { SIDE_NAME } from "../../core/side-style";
import { isMulti } from "../../sim/sides";
import type { ReportContext } from "./types";
import { sideName, placings, ordinal, escapeHtml } from "./format";

/**
 * The report's headline: VICTORY / DEFEAT (a spectator: who won), or DRAW
 * when nobody did — Robot Love, whose lovers get a 💘 note — styled neither
 * as a win nor as a loss.
 */
export function headline(o: {
  winner: Faction | "draw" | null;
  pov: Faction;
  spectator: boolean;
  love: boolean;
}): {
  title: string;
  cls: "win" | "lose" | "draw";
  note: string | null;
} {
  if (o.winner === null) return { title: "NO RESULT", cls: "draw", note: null };
  if (o.winner === "draw")
    return {
      title: "DRAW",
      cls: "draw",
      note: o.love ? "💘 They fell in love" : null,
    };
  if (o.spectator)
    return {
      title: `${SIDE_NAME[o.winner].toUpperCase()} WINS`,
      cls: o.winner === "blue" ? "win" : "lose",
      note: null,
    };
  const won = o.winner === o.pov;
  return {
    title: won ? "VICTORY" : "DEFEAT",
    cls: won ? "win" : "lose",
    note: null,
  };
}

export function headHtml(ctx: ReportContext): string {
  if (ctx.head)
    return `<h1 class="${ctx.head.cls}">${escapeHtml(ctx.head.title)}</h1><p class="time">${escapeHtml(ctx.head.sub)}</p>`;
  const spec = ctx.spectator;
  const h = headline({
    winner: ctx.winner,
    pov: ctx.pov,
    spectator: spec,
    love: !!ctx.world.love,
  });
  // (a free-for-all first: an online one has an opponent too, its head is the placings)
  if (isMulti(ctx.world)) return headMultiHtml(ctx, h);
  if (ctx.opponent && !spec) {
    // (a sound duel: "vs your friend · Riverlands · 7:42 · over sound")
    const line = `vs ${ctx.opponent} · ${mapById(ctx.world.mapId).name} · ${fmtTime(ctx.secs)} · ${ctx.via ?? "over sound"}`;
    return `<h1 class="${h.cls}">${h.title}</h1><p class="time">${h.note ? `${h.note} · ` : ""}${escapeHtml(line)}</p>`;
  }
  const vs = spec
    ? escapeHtml(
        `${ctx.strategies?.blue ?? "Blue"} vs ${ctx.strategies?.red ?? "Red"}`,
      )
    : `vs ${ctx.enemy.strategy} AI (${ctx.enemy.difficulty})`;
  return `<h1 class="${h.cls}">${h.title}</h1><p class="time">${h.note ? `${h.note} · ` : ""}${vs} · ${fmtTime(ctx.secs)}</p>`;
}

/** A free-for-all's head: the result, where you finished, the map and time, and every side's place. */
function headMultiHtml(
  ctx: ReportContext,
  h: { title: string; cls: string; note: string | null },
): string {
  const rows = placings(ctx.world);
  const mine = rows.find((r) => r.faction === ctx.pov);
  const place =
    !ctx.spectator && mine && ctx.winner !== null
      ? `${ordinal(mine.place)} of ${rows.length}`
      : null;
  const line = [
    h.note,
    place,
    `${mapById(ctx.world.mapId).name} free\u2011for\u2011all`,
    fmtTime(ctx.secs),
    ctx.via,
  ]
    .filter(Boolean)
    .join(" · ");
  const named = (f: Faction) =>
    f !== ctx.pov || ctx.spectator ? ctx.names?.[f] : undefined;
  const who = (f: Faction) =>
    escapeHtml(
      ctx.spectator && ctx.strategies?.[f]
        ? `${SIDE_NAME[f]} · ${ctx.strategies[f]}`
        : named(f)
          ? `${SIDE_NAME[f]} · ${named(f)}`
          : sideName(f, ctx),
    );
  const list = rows
    .map(
      (r) =>
        `<li class="${r.faction === ctx.pov && !ctx.spectator ? "me" : ""}"><i class="${r.faction}"></i>${ordinal(r.place)} ${who(r.faction)}</li>`,
    )
    .join("");
  return `<h1 class="${h.cls}">${h.title}</h1><p class="time">${escapeHtml(line)}</p><ol class="aar-placings">${list}</ol>`;
}

export function momentsHtml(ctx: ReportContext): string | null {
  if (ctx.moments.length === 0) return null;
  return `<ol class="aar-moments">${ctx.moments
    .map(
      (m, i) =>
        `<li class="${m.tone}" data-i="${i}"><b class="n">${i + 1}</b><div><span class="mt">${m.title} · ${fmtTime(m.t)}</span><span class="mx"></span></div></li>`,
    )
    .join("")}</ol>`;
}
