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

type Placed = Weighed & { place: number };
type Pretty = State["weighoff"]["pretty"];

/** What the day decided: the facts the prizes, the books and the Crier all read. */
interface Verdict {
  /** Your best-placed entry. */
  best: Placed | null;
  /** Your heaviest valid entry. */
  top: Weighed | null;
  pb: boolean;
  record: boolean;
  crown: boolean;
}

/** The prize list being built; a prize of nothing is not listed. */
function purse() {
  const prizes: Prize[] = [];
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
  return { prizes, add };
}
type Add = ReturnType<typeof purse>["add"];

/** The Heaviest prize or the place ribbon for `e`'s place. */
function payPlace(add: Add, e: WeighoffEntry, w: number, place: number) {
  const { heaviest } = PZ;
  if (place <= 3)
    add(
      "prizes",
      `${ord(place)} Heaviest: ${e.name}`,
      (heaviest.perLb[place - 1] ?? 0) * w,
      { id: e.id },
    );
  else if (
    place >= heaviest.ribbonPlaces[0] &&
    place <= heaviest.ribbonPlaces[1]
  )
    add("prizes", `${ord(place)} place ribbon: ${e.name}`, heaviest.ribbon, {
      id: e.id,
    });
}

/** Writes `place` on each of your entries and pays for it. Returns those that placed. */
function placeMine(mine: WeighoffEntry[], ranked: Weighed[], add: Add) {
  const placed: Placed[] = [];
  for (const e of mine) {
    const i = ranked.findIndex((x) => x === e);
    const place = i < 0 ? null : i + 1;
    const r = ranked[i];
    e.place = place;
    if (!r || !place) continue;
    payPlace(add, e, r.W, place);
    placed.push(Object.assign(r, { place }));
  }
  return placed;
}

/** Your pretty-board places. */
const prettyOfMine = (pr: Pretty) =>
  (pr?.board ?? []).flatMap((b) =>
    b.id.startsWith("you") && b.place ? [{ id: b.id, place: b.place }] : [],
  );

/** The year-long bonuses: First-Timer, personal best and the Cove record. */
function payBonuses(
  add: Add,
  wo: State["weighoff"],
  year: number,
  valid: Weighed[],
  top: Weighed | null,
) {
  const pb = !!top && year >= PZ.personalBestFrom && top.W > (wo.best?.W ?? 0);
  const record = !!top && top.W > wo.record.W;
  if (year === 1 && valid.length)
    add("prizes", "First-Timer ribbon", PZ.firstTimer);
  if (pb) add("prizes", "Personal best", PZ.personalBest);
  if (record) add("prizes", "Cove record!", PZ.record);
  return { pb, record };
}

function payPretty(
  s: State,
  add: Add,
  prettyMine: { id: string; place: number }[],
) {
  for (const b of prettyMine)
    if (b.place <= 3)
      add(
        "prizes",
        `${ord(b.place)} Prettiest: ${entryOf(s, b.id)?.name ?? b.id}`,
        PZ.pretty[b.place - 1] ?? 0,
      );
}

/** The shiny auction: each shiny up for it sells and the Crier says so. */
function sellShinies(s: State, ctx: Ctx, add: Add) {
  for (const sh of s.patch?.shinies || []) {
    if (sh.state !== "auction" || !sh.value) continue;
    const kind = own(LINES.wo.shinyNames, sh.kind) ?? "shiny";
    add("auction", `Shiny auction: the ${kind}`, sh.value, { shiny: sh.id });
    sh.state = "sold";
    ctx.story("auction", LINES.crier.shiny.score, {
      P: sh.value,
      KIND: kind.toUpperCase(),
    });
  }
}

/** The record books, the giants' results, the rivals' lines (the Grange names them by these). */
function writeBooks(s: State, mine: WeighoffEntry[], v: Verdict) {
  const wo = s.weighoff;
  const y = s.clock.year;
  for (const e of mine) {
    const p = plantOfEntry(s, e);
    if (!p) continue;
    giant.recordResult(s, p, {
      W: e.W ?? null,
      place: e.place ?? null,
      exhibition: !!e.exhibition,
      dq: !!e.exhibition,
      pct: e.pct ?? null,
      pretty: wo.pretty?.board.find((b) => b.id === e.id)?.place ?? null,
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
  if (v.top && v.top.W > (wo.best?.W ?? 0))
    wo.best = { W: v.top.W, year: y, name: v.top.name };
  if (v.top && v.record)
    wo.record = {
      W: v.top.W,
      who: s.meta.surname,
      year: y,
      you: true,
      name: v.top.name,
    };
}

/** The rival you beat, in line behind your best place: he vows revenge (+6% next year). */
function beatenRival(ranked: Weighed[], best: Placed | null) {
  if (!best) return undefined;
  return ranked
    .slice(ranked.indexOf(best) + 1)
    .find((e) => !e.you && realRival(e.id) && e.id !== "lindqvist");
}

/** The Crier's story beats (the verdict was spoken at her reveal). */
function crier(s: State, ctx: Ctx, v: Verdict) {
  const wo = s.weighoff;
  const { top, best, pb, record, crown } = v;
  if (top && record)
    ctx.story("record", LINES.crier.record.score, {
      NAME: nameOf(top),
      W: commas(top.W),
    });
  if (best && crown)
    ctx.story("doubleCrown", LINES.crier.doubleCrown.score, {
      NAME: nameOf(best),
    });
  placeBeat(ctx, best);
  if (top && pb && !record)
    ctx.story("pb", LINES.wo.crier.pb.score, {
      NAME: nameOf(top),
      W: commas(top.W),
    });
  const pr = wo.pretty;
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
}

const nameOf = (e: WeighoffEntry) => (e.name || "her").toUpperCase();

/** The beat for your best place: first, second or third. */
function placeBeat(ctx: Ctx, best: Placed | null) {
  if (!best) return;
  const args = { NAME: nameOf(best), W: commas(best.W) };
  if (best.place === 1) ctx.story("heaviest", LINES.crier.heaviest.score, args);
  else if (best.place === 2)
    ctx.story("second", LINES.wo.crier.second.score, args);
  else if (best.place === 3)
    ctx.story("third", LINES.wo.crier.third.score, args);
}

/** The mayor reads out the winner; Vance sulks if you beat him. */
function mayorSpeaks(
  s: State,
  ctx: Ctx,
  winner: Weighed | undefined,
  beaten: WeighoffEntry | undefined,
) {
  if (winner) {
    const w = commas(winner.W);
    const text = winner.you
      ? line(s, L.youWin, { name: winner.name, w })
      : line(s, L.winner, {
          who: rivalOf(winner.id)?.name || winner.grower,
          w,
        });
    say(ctx, "mayor", text);
  }
  if (
    beaten?.id === "vance" &&
    !s.weighoff.entries.find((e) => e.id === "vance")?.dq
  )
    say(ctx, "vance", LINES.vance.beaten);
}

export function settle(s: State, ctx: Ctx, st: WeighoffStepOf<"results">) {
  const wo = s.weighoff;
  const ranked = rankOf(wo.entries);
  const mine = wo.entries.filter((e) => e.you);
  const { prizes, add } = purse();

  const placed = placeMine(mine, ranked, add);
  const best = placed.reduce<Placed | null>(
    (b, e) => (!b || e.place < b.place ? e : b),
    null,
  );
  const valid = mine.filter((e): e is Weighed => !e.exhibition && isWeighed(e));
  const top = [...valid].sort((a, b) => b.W - a.W)[0] ?? null;
  const { pb, record } = payBonuses(add, wo, s.clock.year, valid, top);

  const prettyMine = prettyOfMine(wo.pretty);
  payPretty(s, add, prettyMine);
  const crown =
    !!best &&
    best.place === 1 &&
    prettyMine.some((b) => b.id === best.id && b.place === 1);
  if (crown) add("prizes", "Double Crown", PZ.doubleCrown);
  sellShinies(s, ctx, add);
  for (const p of prizes) ctx.money(p.amount, p.cat);

  const verdict: Verdict = { best, top, pb, record, crown };
  writeBooks(s, mine, verdict);
  const beaten = beatenRival(ranked, best);
  wo.vows = beaten && isRivalId(beaten.id) ? beaten.id : null;

  const winner = ranked[0];
  const exhibition = mine.some((e) => !!e.exhibition);
  const total = prizes.reduce((a, p) => a + p.amount, 0);
  Object.assign(st, {
    place: best?.place ?? null,
    prizes,
    total,
    pb,
    record,
    crown,
    best: top?.id ?? null,
    W: top?.W ?? null,
    pct: top?.pct ?? null,
    prettyPlace: wo.pretty?.place ?? null,
    winner: winner?.id ?? null,
    vows: wo.vows,
    exhibition,
  });
  crier(s, ctx, verdict);
  mayorSpeaks(s, ctx, winner, beaten);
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
      year: s.clock.year,
      place: st.place,
      W: top?.W ?? null,
      pct: top?.pct ?? null,
      name: top?.name ?? giant.plants(s)[0]?.name ?? null,
      exhibition,
      pretty: st.prettyPlace,
      total,
      winner: winner ? { id: winner.id, W: winner.W } : null,
      crown,
      record,
    },
  ];
  ctx.emit({ type: "weighoff/results", place: st.place, total });
}
