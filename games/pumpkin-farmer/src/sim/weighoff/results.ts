// Results, prizes and the record (design §8 prize table).
import { isRivalId, rivalOf } from "../tuning.js";
import { own } from "../util.js";
import { LINES, line } from "../story.js";
import * as giant from "../giant.js";
import * as gen from "../genetics.js";
import type { State, Ctx } from "../types.js";
import type { Prize, WeighoffEntry, WeighoffStepOf } from "../state.js";
import { L, PZ, RV, commas, isWeighed, type Weighed } from "./ctx.js";
import { entryOf, plantOfEntry, rankOf } from "./lookups.js";
import { say } from "./speech.js";

// ------------------------------------------------------------ results, prizes and the record (design §8 prize table)
const ord = (n: number) =>
  `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;
const realRival = (id: string) => {
  const R = rivalOf(id);
  return !!R && !R.gag;
};

export function settle(s: State, ctx: Ctx, st: WeighoffStepOf<"results">) {
  const wo = s.weighoff,
    y = s.clock.year,
    ranked = rankOf(wo.entries),
    prizes: Prize[] = [];
  const add = (
    cat: string,
    label: string,
    amount: number,
    extra: Partial<Prize> = {},
  ) => {
    if (amount > 0)
      prizes.push({
        cat,
        label,
        amount: Math.round(amount * 100) / 100,
        ...extra,
      });
  };
  const mine = wo.entries.filter((e) => e.you);
  const placed: (Weighed & { place: number })[] = [];
  for (const e of mine) {
    const i = ranked.findIndex((x) => x === e),
      pl = i < 0 ? null : i + 1,
      r = ranked[i];
    e.place = pl;
    if (!r || !pl) continue;
    if (pl <= 3)
      add(
        "prizes",
        `${ord(pl)} Heaviest: ${e.name}`,
        (PZ.heaviest.perLb[pl - 1] ?? 0) * r.W,
        { id: e.id },
      );
    else if (
      pl >= PZ.heaviest.ribbonPlaces[0] &&
      pl <= PZ.heaviest.ribbonPlaces[1]
    )
      add("prizes", `${ord(pl)} place ribbon: ${e.name}`, PZ.heaviest.ribbon, {
        id: e.id,
      });
    placed.push(Object.assign(r, { place: pl }));
  }
  const best = placed.reduce<(Weighed & { place: number }) | null>(
    (b, e) => (!b || e.place < b.place ? e : b),
    null,
  );
  const valid = mine.filter((e): e is Weighed => !e.exhibition && isWeighed(e));
  if (y === 1 && valid.length)
    add("prizes", "First-Timer ribbon", PZ.firstTimer);
  const top = valid.sort((a, b) => b.W - a.W)[0] ?? null;
  const prevBest = wo.best?.W ?? 0;
  const pb = !!top && y >= PZ.personalBestFrom && top.W > prevBest;
  if (pb) add("prizes", "Personal best", PZ.personalBest);
  const record = !!top && top.W > wo.record.W;
  if (record) add("prizes", "Cove record!", PZ.record);
  // Prettiest
  const pr = wo.pretty;
  const prettyMine = pr
    ? pr.board.flatMap((b) =>
        b.id.startsWith("you") && b.place ? [{ id: b.id, place: b.place }] : [],
      )
    : [];
  for (const b of prettyMine)
    if (b.place <= 3)
      add(
        "prizes",
        `${ord(b.place)} Prettiest: ${entryOf(s, b.id)?.name ?? b.id}`,
        PZ.pretty[b.place - 1] ?? 0,
      );
  const crown =
    !!best &&
    best.place === 1 &&
    prettyMine.some((b) => b.id === best.id && b.place === 1);
  if (crown) add("prizes", "Double Crown", PZ.doubleCrown);
  // the shiny auction
  for (const sh of s.patch?.shinies || [])
    if (sh.state === "auction" && sh.value) {
      const kind = own(LINES.wo.shinyNames, sh.kind) ?? "shiny";
      add("auction", `Shiny auction: the ${kind}`, sh.value, { shiny: sh.id });
      sh.state = "sold";
      ctx.story("auction", LINES.crier.shiny.score, {
        P: sh.value,
        KIND: kind.toUpperCase(),
      });
    }
  for (const p of prizes) ctx.money(p.amount, p.cat);
  const total = prizes.reduce((a, p) => a + p.amount, 0);
  // the record books, the giants' results, the rivals' lines (the Grange names them by these)
  for (const e of mine) {
    const p = plantOfEntry(s, e);
    if (!p) continue;
    giant.recordResult(s, p, {
      W: e.W ?? null,
      place: e.place ?? null,
      exhibition: !!e.exhibition,
      dq: !!e.exhibition,
      pct: e.pct ?? null,
      pretty: pr?.board.find((b) => b.id === e.id)?.place ?? null,
    });
  }
  // a disqualified rival keeps last year's official line weight (the scale still read one the first time)
  for (const e of wo.entries)
    if (
      !e.you &&
      !e.gag &&
      e.W !== undefined &&
      e.weighed &&
      isRivalId(e.id) &&
      (!e.dq || !wo.lines[e.id])
    )
      wo.lines[e.id] = { W: e.W, year: y };
  if (top && top.W > prevBest) wo.best = { W: top.W, year: y, name: top.name };
  if (top && record)
    wo.record = {
      W: top.W,
      who: s.meta.surname,
      year: y,
      you: true,
      name: top.name,
    };
  // who did you beat? that rival vows revenge (+6% next year)
  const beaten = best
    ? ranked
        .slice(ranked.indexOf(best) + 1)
        .find((e) => !e.you && realRival(e.id) && e.id !== "lindqvist")
    : undefined;
  wo.vows = beaten && isRivalId(beaten.id) ? beaten.id : null;
  // the Crier's story beats (the verdict was spoken at her reveal)
  st.place = best?.place ?? null;
  st.prizes = prizes;
  st.total = total;
  st.pb = pb;
  st.record = record;
  st.crown = crown;
  st.best = top?.id ?? null;
  st.W = top?.W ?? null;
  st.pct = top?.pct ?? null;
  st.prettyPlace = pr?.place ?? null;
  st.winner = ranked[0]?.id ?? null;
  st.vows = wo.vows;
  st.exhibition = mine.some((e) => !!e.exhibition);
  const nameOf = (e: WeighoffEntry) => (e.name || "her").toUpperCase(),
    W = (e: Weighed) => commas(e.W);
  if (top && record)
    ctx.story("record", LINES.crier.record.score, {
      NAME: nameOf(top),
      W: W(top),
    });
  if (best && crown)
    ctx.story("doubleCrown", LINES.crier.doubleCrown.score, {
      NAME: nameOf(best),
    });
  if (best?.place === 1)
    ctx.story("heaviest", LINES.crier.heaviest.score, {
      NAME: nameOf(best),
      W: W(best),
    });
  else if (best && (best.place === 2 || best.place === 3))
    ctx.story(
      best.place === 2 ? "second" : "third",
      LINES.wo.crier[best.place === 2 ? "second" : "third"].score,
      { NAME: nameOf(best), W: W(best) },
    );
  if (top && pb && !record)
    ctx.story("pb", LINES.wo.crier.pb.score, { NAME: nameOf(top), W: W(top) });
  const prettiest =
    pr?.place === 1
      ? entryOf(s, pr.board.find((b) => b.place === 1)?.id)
      : null;
  if (prettiest)
    ctx.story("prettiest", LINES.crier.prettiest.score, {
      NAME: nameOf(prettiest),
    });
  if (wo.vows)
    ctx.story("vows", LINES.wo.crier.vows.score, {
      WHO: (RV[wo.vows].name.split(" ").pop() ?? "").toUpperCase(),
    });
  if (s.giant.mustache) ctx.story("mustache", LINES.crier.mustache.score, {});
  const winner = ranked[0];
  if (winner && !winner.you)
    say(
      ctx,
      "mayor",
      line(s, L.winner, {
        who: rivalOf(winner.id)?.name || winner.grower,
        w: W(winner),
      }),
    );
  else if (winner)
    say(ctx, "mayor", line(s, L.youWin, { name: winner.name, w: W(winner) }));
  if (beaten?.id === "vance" && !wo.entries.find((e) => e.id === "vance")?.dq)
    say(ctx, "vance", LINES.vance.beaten);
  // her seeds are already the talk of the Grange (they are scooped at Halloween)
  if (top)
    st.seeds = line(s, L.seeds, {
      short: gen.pedigreeName({
        surname: s.meta.surname,
        weight: top.W,
        est: null,
        dmg: false,
      }).short,
    });
  wo.history = [
    ...wo.history.slice(-11),
    {
      year: y,
      place: st.place,
      W: top?.W ?? null,
      pct: top?.pct ?? null,
      name: top?.name ?? giant.plants(s)[0]?.name ?? null,
      exhibition: mine.some((e) => !!e.exhibition),
      pretty: st.prettyPlace,
      total,
      winner: winner ? { id: winner.id, W: winner.W } : null,
      crown,
      record,
    },
  ];
  ctx.emit({ type: "weighoff/results", place: st.place, total });
}
