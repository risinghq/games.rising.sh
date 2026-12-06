import { POWER_KINDS, POWER_NAMES } from "../../sim/powers";
import type { Faction, FactionStats, PerSide, World } from "../../sim/types";
import { peakArmy, type Chronicle } from "../../core/chronicle";
import { DUO, isMulti, perSide, rivalsOf, sidesOf } from "../../sim/sides";
import type { ReportContext } from "./types";
import { sideName, escapeHtml } from "./format";

const KNOWN_STATS = new Set([
  "unitsBuilt",
  "unitsLost",
  "unitsKilled",
  "buildingsLost",
  "buildingsKilled",
  "scrapHarvested",
  "scrapSalvaged",
]);

/** Friendly labels for stats other features may add to FactionStats. */
const EXTRA_LABELS: Record<string, string> = {
  scrapSalvaged: "Scrap salvaged",
  salvaged: "Scrap salvaged",
  salvage: "Salvage",
  bounty: "Bounty earned",
  bountyEarned: "Bounty earned",
  calldowns: "Calldowns used",
  calldownsUsed: "Calldowns used",
  drops: "Supply drops taken",
  dropsCaptured: "Supply drops taken",
  uplinkSeconds: "Uplink time (s)",
  aircraftKilled: "Aircraft downed",
  mastodonsKilled: "Mastodons destroyed",
  killsByBuildings: "Kills by defences",
};

const humanize = (k: string) => {
  const s = k.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Numeric FactionStats fields beyond the core set, read defensively. */
export function extraStatRows(
  blue: FactionStats,
  red: FactionStats,
  max = 4,
): { label: string; a: number; b: number }[] {
  const A = blue as unknown as Record<string, unknown>;
  const B = red as unknown as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(A), ...Object.keys(B)])].filter(
    (k) => !KNOWN_STATS.has(k),
  );
  const rows: { label: string; a: number; b: number }[] = [];
  const seen = new Set<string>();
  for (const k of keys) {
    const a = typeof A[k] === "number" ? (A[k] as number) : 0;
    const b = typeof B[k] === "number" ? (B[k] as number) : 0;
    if (typeof A[k] !== "number" && typeof B[k] !== "number") continue;
    if (!Number.isFinite(a) || !Number.isFinite(b) || (a === 0 && b === 0))
      continue;
    const label = EXTRA_LABELS[k] ?? humanize(k);
    if (seen.has(label)) continue;
    seen.add(label);
    rows.push({ label, a, b });
  }
  // known extras first, in the table's preferred order
  const rank = (l: string) => {
    const i = Object.values(EXTRA_LABELS).indexOf(l);
    return i < 0 ? 99 : i;
  };
  rows.sort((p, q) => rank(p.label) - rank(q.label));
  return rows.slice(0, max);
}

export function statsHtml(ctx: ReportContext): string {
  if (isMulti(ctx.world)) return statsMultiHtml(ctx);
  const st = (f: Faction) => ctx.world.factions[f].stats;
  const p: Faction = ctx.spectator ? "blue" : ctx.pov;
  const q: Faction = p === "blue" ? "red" : "blue";
  const row = (label: string, a: number, b: number) => {
    const A = Math.floor(a);
    const B = Math.floor(b);
    return `<tr><td>${label}</td><td>${A}</td><td>${B}</td></tr>`;
  };
  const rows = [
    row("Units destroyed", st(p).unitsKilled, st(q).unitsKilled),
    row(
      "Buildings destroyed",
      st(p).buildingsKilled ?? 0,
      st(q).buildingsKilled ?? 0,
    ),
    row("Units built", st(p).unitsBuilt, st(q).unitsBuilt),
    row("Units lost", st(p).unitsLost, st(q).unitsLost),
    row("Scrap harvested", st(p).scrapHarvested, st(q).scrapHarvested),
  ];
  // Goliaths (only when someone fielded one: most matches never get that far)
  const gol = goliathsFielded(ctx.chronicle);
  if (gol.blue + gol.red > 0)
    rows.splice(3, 0, row("Goliaths fielded", gol[p] ?? 0, gol[q] ?? 0));
  // battlefield salvage and calldowns (not every mode has them: rows only when something happened)
  const salv = (f: Faction) => st(f).scrapSalvaged ?? 0;
  if (salv(p) + salv(q) > 0) rows.push(row("Scrap salvaged", salv(p), salv(q)));
  const calls = calldownCounts(ctx.world);
  if (calls.blue.total + calls.red.total > 0)
    rows.push(
      `<tr title="${escapeHtml(`${calldownBreakdown(calls[p].by)} · ${calldownBreakdown(calls[q].by)}`)}"><td>Calldowns</td><td>${calls[p].total}</td><td>${calls[q].total}</td></tr>`,
    );
  // map objectives (skirmish only): Uplinks captured, crates claimed, scrap they paid
  const obj = ctx.world.objectives;
  if (obj && obj.uplinks.length > 0) {
    const os = (f: Faction) => obj.stats[f];
    rows.push(row("Uplinks captured", os(p).captures, os(q).captures));
    rows.push(row("Crates claimed", os(p).crates, os(q).crates));
    rows.push(
      row(
        "Objective scrap",
        os(p).uplinkScrap + os(p).crateScrap,
        os(q).uplinkScrap + os(q).crateScrap,
      ),
    );
  }
  rows.push(
    row(
      "Peak army",
      peakArmy(ctx.chronicle.samples, p),
      peakArmy(ctx.chronicle.samples, q),
    ),
  );
  const ex = extraStatRows(st("blue"), st("red"));
  for (const r of ex)
    rows.push(row(r.label, p === "blue" ? r.a : r.b, p === "blue" ? r.b : r.a));
  return `<table class="aar-stats">
    <tr><th></th><th class="hb"><i class="${p}"></i>${sideName(p, ctx)}</th><th class="hb"><i class="${q}"></i>${sideName(q, ctx)}</th></tr>
    ${rows.join("")}</table>`;
}

/** A free-for-all's stats: a column per side, yours first (a spectator's in side order). */
function statsMultiHtml(ctx: ReportContext): string {
  const w = ctx.world;
  const sides = ctx.spectator
    ? [...sidesOf(w)]
    : [ctx.pov, ...rivalsOf(w, ctx.pov)];
  const st = (f: Faction) => w.factions[f].stats;
  const row = (label: string, v: (f: Faction) => number) =>
    `<tr><td>${label}</td>${sides.map((f) => `<td>${Math.floor(v(f))}</td>`).join("")}</tr>`;
  const rows = [
    row("Units destroyed", (f) => st(f).unitsKilled),
    row("Buildings destroyed", (f) => st(f).buildingsKilled ?? 0),
    row("Units built", (f) => st(f).unitsBuilt),
    row("Units lost", (f) => st(f).unitsLost),
    row("Scrap harvested", (f) => st(f).scrapHarvested),
  ];
  const gol = goliathsFielded(ctx.chronicle);
  if (sides.some((f) => (gol[f] ?? 0) > 0))
    rows.splice(
      3,
      0,
      row("Goliaths fielded", (f) => gol[f] ?? 0),
    );
  if (sides.some((f) => (st(f).scrapSalvaged ?? 0) > 0))
    rows.push(row("Scrap salvaged", (f) => st(f).scrapSalvaged ?? 0));
  const calls = calldownCounts(w);
  if (sides.some((f) => calls[f].total > 0))
    rows.push(row("Calldowns", (f) => calls[f].total));
  if (w.objectives?.uplinks.length) {
    const os = (f: Faction) => w.objectives.stats[f];
    rows.push(row("Uplinks captured", (f) => os(f).captures));
    rows.push(row("Crates claimed", (f) => os(f).crates));
  }
  rows.push(row("Peak army", (f) => peakArmy(ctx.chronicle.samples, f)));
  const head = sides
    .map((f) => `<th class="hb"><i class="${f}"></i>${sideName(f, ctx)}</th>`)
    .join("");
  return `<table class="aar-stats multi"><tr><th></th>${head}</tr>${rows.join("")}</table>`;
}

/** Goliaths each side playing fielded this match: those it started with (Nomads) and those that walked off a Gantry. */
export function goliathsFielded(
  c: Pick<Chronicle, "built"> &
    Partial<Pick<Chronicle, "startGoliaths" | "sides">>,
): PerSide<number> {
  const start = c.startGoliaths;
  return Object.fromEntries(
    (c.sides ?? DUO).map((f) => [
      f,
      (start?.[f] ?? 0) + (c.built[f]?.["goliath"] ?? 0),
    ]),
  ) as PerSide<number>;
}

/** Calldowns fired per side (World.powers.fired), with the per-power counts. */
export function calldownCounts(
  w: World,
): Record<Faction, { total: number; by: [string, number][] }> {
  const one = (f: Faction) => {
    const fired = w.powers?.fired?.[f];
    const by = POWER_KINDS.map(
      (k) => [POWER_NAMES[k], fired?.[k] ?? 0] as [string, number],
    ).filter(([, n]) => n > 0);
    return { total: by.reduce((s, [, n]) => s + n, 0), by };
  };
  return perSide(one);
}

const calldownBreakdown = (by: [string, number][]) =>
  by.length ? by.map(([k, n]) => `${n} ${k}`).join(", ") : "none";
