import type { Faction, PerSide } from "../../sim/types";
import { FACTIONS, otherSide as other } from "../../sim/sides";
import { powerName } from "../calldown-credit";
import { SIDE_NAME } from "../../core/side-style";
import { biggestBattle, firstBlood, swingStrike } from "./battles";
import type { DeathRec, MapRefs, Moment, Sample } from "./records";
import { pulledAway, turningPoint } from "./turns";
import { fmtTime, placeName, shortK, unitName } from "./words";

/** An HQ that fell this long before the end of the match was fought on without (sim seconds). */
const FOUGHT_ON_S = 5;

/** The first Goliath of the match (any side), from the first-built log. */
function firstGoliath(
  firstBuilt: PerSide<Record<string, number>> | undefined,
): { faction: Faction; t: number } | null {
  let best: { faction: Faction; t: number } | null = null;
  for (const f of FACTIONS) {
    const t = firstBuilt?.[f]?.["goliath"];
    if (t !== undefined && (!best || t < best.t)) best = { faction: f, t };
  }
  return best;
}

/**
 * The story beats, in time order, phrased for `pov` (null = spectator). With
 * `firstBuilt` (the chronicle has it) the Goliath beats join in: the first
 * one to walk off a Gantry, and an HQ that fell while its Goliath fought on.
 * One Goliath beat (the match's first, not one per side) and at most one HQ
 * beat per side, so the chart's numbered marks stay readable. With `love`, a
 * Robot Love draw is the last beat.
 */
export function moments(
  c: {
    samples: Sample[];
    deaths: DeathRec[];
    refs: MapRefs;
    firstBuilt?: PerSide<Record<string, number>>;
    love?: { t: number; x: number; y: number } | null;
    /** A free-for-all's sides and knock-outs (Chronicle.sides, .out): its own story (momentsMulti). */
    sides?: readonly Faction[];
    out?: readonly { faction: Faction; t: number; by: Faction | null }[];
  },
  pov: Faction | null,
): Moment[] {
  if ((c.sides?.length ?? 2) > 2) return momentsMulti(c, pov);
  const out: Moment[] = [];
  const side = (f: Faction) =>
    pov === null ? SIDE_NAME[f] : f === pov ? "you" : "they";
  const yours = (f: Faction) =>
    pov === null ? `${SIDE_NAME[f]}'s` : f === pov ? "your" : "their";
  const Cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const toneFor = (good: Faction | null): Moment["tone"] =>
    good === null || pov === null ? "neutral" : good === pov ? "good" : "bad";

  const fb = firstBlood(c.deaths);
  if (fb) {
    const killer = other(fb.faction);
    const by = fb.power
      ? `${Cap(yours(killer))} ${powerName(fb.power)}`
      : fb.killerKind
        ? `${Cap(yours(killer))} ${unitName(fb.killerKind)}`
        : fb.byBuilding
          ? `${Cap(yours(killer))} defences`
          : Cap(side(killer));
    out.push({
      kind: "first-blood",
      t: fb.t,
      title: "First blood",
      text: `${by} took out ${yours(fb.faction)} ${unitName(fb.unitKind)}`,
      tone: toneFor(killer),
    });
  }

  const b = biggestBattle(c.deaths);
  if (b) {
    const where = placeName(c.refs, b.x, b.y, pov);
    const p: Faction = pov ?? "blue";
    const q: Faction = other(p);
    const winner =
      b.lost.blue === b.lost.red
        ? null
        : (b.lost.blue ?? 0) < (b.lost.red ?? 0)
          ? "blue"
          : "red";
    // "they lost 9 (4 to your Sky Hammer)"
    const to = (f: Faction) =>
      b.strike && b.strike.victim === f
        ? ` (${b.strike.n} to ${yours(other(f))} ${powerName(b.strike.power)})`
        : "";
    out.push({
      kind: "battle",
      t: b.t,
      title: "Biggest battle",
      text: `${Cap(where)}: ${side(p)} lost ${b.lost[p] ?? 0}${to(p)}, ${side(q)} lost ${b.lost[q] ?? 0}${to(q)}`,
      tone: toneFor(winner),
    });
  }

  const turn = turningPoint(c.samples);
  if (turn) {
    const l = turn.leader;
    const lead = `${shortK(turn.army[l] ?? 0)} vs ${shortK(turn.army[other(l)] ?? 0)}`;
    // a strike by the new leader just before the turn is the story: "… after your Sky Hammer"
    const swing = swingStrike(c.deaths, l, turn.t);
    const after = swing ? ` after ${yours(l)} ${powerName(swing)}` : "";
    const text =
      pov === null
        ? `${side(l)}'s army pulled ahead${after} (${lead})${turn.toEnd ? " and never looked back" : ""}`
        : l === pov
          ? `Your army overtook theirs${after} (${lead})${turn.toEnd ? " and never looked back" : ""}`
          : `Their army overtook yours${after} (${lead})${turn.toEnd ? " and kept the lead" : ""}`;
    out.push({
      kind: "turn",
      t: turn.t,
      title: "Turning point",
      text,
      tone: toneFor(l),
    });
  } else {
    // the lead never changed hands: when did it become decisive?
    const pa = pulledAway(c.samples);
    if (pa) {
      const l = pa.leader;
      const lead = `${shortK(pa.army[l] ?? 0)} vs ${shortK(pa.army[other(l)] ?? 0)}`;
      out.push({
        kind: "lead",
        t: pa.t,
        title: "Pulled ahead",
        text:
          pov === null
            ? `${side(l)}'s army pulled away (${lead}) and stayed ahead`
            : l === pov
              ? `Your army pulled away (${lead}) and stayed ahead`
              : `Their army pulled away (${lead}); you never caught up`,
        tone: toneFor(l),
      });
    }
  }

  // the first Goliath to walk off a Gantry (the match's first: one beat, not one per side; under
  // Nomads the Goliaths a side starts with were never built, so "off the Gantry" still holds)
  const fg = firstGoliath(c.firstBuilt);
  if (fg) {
    const f = fg.faction;
    out.push({
      kind: "goliath",
      t: fg.t,
      title: "Goliath",
      text: `${Cap(yours(f))} first Goliath walked off ${pov !== null && f !== pov ? "their" : "the"} Gantry`,
      tone: toneFor(f),
    });
  }

  // an HQ that fell while the match went on: its Goliath fought on (a side that never fielded one isn't this story)
  const end = c.samples.at(-1)?.t ?? 0;
  for (const d of c.deaths) {
    if (d.buildingKind !== "hq" || end - d.t < FOUGHT_ON_S) continue;
    const had = c.firstBuilt?.[d.faction]?.["goliath"];
    if (had === undefined || had > d.t) continue;
    out.push({
      kind: "hq",
      t: d.t,
      title: "HQ destroyed",
      text: `${Cap(yours(d.faction))} HQ fell; ${yours(d.faction)} Goliath fought on for ${fmtTime(end - d.t)}`,
      tone: toneFor(other(d.faction)),
    });
  }

  // Robot Love: the match ended with two Goliaths falling for each other (a draw, so nobody's beat)
  if (c.love) {
    const where = placeName(c.refs, c.love.x, c.love.y, pov);
    out.push({
      kind: "love",
      t: c.love.t,
      title: "Robot Love",
      text:
        pov === null
          ? `Blue's and Red's Goliaths fell in love ${where}: a draw`
          : `Your Goliath and theirs fell in love ${where}: a draw`,
      tone: "neutral",
    });
  }
  return out.sort((a, b2) => a.t - b2.t);
}

/**
 * A free-for-all's story beats (moments, four sides): first blood, the
 * biggest brawl and who came off worst, each knock-out (and by whom), and
 * the first Goliath. Who led on army value swings too often between four
 * sides to make a "turning point", so there is none.
 */
function momentsMulti(
  c: {
    deaths: DeathRec[];
    refs: MapRefs;
    firstBuilt?: PerSide<Record<string, number>>;
    out?: readonly { faction: Faction; t: number; by: Faction | null }[];
  },
  pov: Faction | null,
): Moment[] {
  const out: Moment[] = [];
  const name = (f: Faction) => (f === pov ? "you" : SIDE_NAME[f]);
  const yours = (f: Faction) => (f === pov ? "your" : `${SIDE_NAME[f]}'s`);
  const Cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const toneFor = (
    good: Faction | null,
    bad: Faction | null = null,
  ): Moment["tone"] =>
    pov === null
      ? "neutral"
      : good === pov
        ? "good"
        : bad === pov
          ? "bad"
          : "neutral";

  const fb = firstBlood(c.deaths);
  if (fb) {
    const killer = fb.by ?? null;
    const by = killer
      ? `${Cap(yours(killer))} ${fb.power ? powerName(fb.power) : fb.killerKind ? unitName(fb.killerKind) : fb.byBuilding ? "defences" : "forces"}`
      : "Someone";
    out.push({
      kind: "first-blood",
      t: fb.t,
      title: "First blood",
      text: `${by} took out ${yours(fb.faction)} ${unitName(fb.unitKind)}`,
      tone: toneFor(killer, fb.faction),
    });
  }

  const b = biggestBattle(c.deaths);
  if (b) {
    const where = placeName(c.refs, b.x, b.y, pov);
    const lost = (f: Faction) => b.lost[f] ?? 0;
    const losers = (Object.keys(b.lost) as Faction[])
      .filter((f) => lost(f) > 0)
      .sort((x, y) => lost(y) - lost(x));
    const text = losers.map((f) => `${name(f)} lost ${b.lost[f]}`).join(", ");
    out.push({
      kind: "battle",
      t: b.t,
      title: "Biggest battle",
      text: `${Cap(where)}: ${text}`,
      tone: toneFor(losers.at(-1) ?? null, losers[0] ?? null),
    });
  }

  for (const o of c.out ?? []) {
    const by = o.by
      ? `${o.by === pov ? "by you" : `by ${SIDE_NAME[o.by]}`}`
      : "";
    out.push({
      kind: "hq",
      t: o.t,
      title: o.faction === pov ? "Knocked out" : `${SIDE_NAME[o.faction]} out`,
      text:
        o.faction === pov
          ? `You were knocked out${by ? ` ${by}` : ""}`
          : `${SIDE_NAME[o.faction]} was knocked out${by ? ` ${by}` : ""}`,
      tone: toneFor(o.by, o.faction),
    });
  }

  const fg = firstGoliath(c.firstBuilt);
  if (fg)
    out.push({
      kind: "goliath",
      t: fg.t,
      title: "Goliath",
      text: `${Cap(yours(fg.faction))} first Goliath walked off the Gantry`,
      tone: toneFor(fg.faction),
    });
  return out.sort((a, b2) => a.t - b2.t);
}
