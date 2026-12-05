import type { Faction, PerSide } from "../../sim/types";
import { otherSide as other } from "../../sim/sides";
import type { DeathRec, Sample } from "./records";
import { fmtTime } from "./words";

export interface TipInput {
  pov: Faction;
  won: boolean;
  duration: number;
  difficulty: string;
  built: PerSide<Record<string, number>>;
  firstBuilt: PerSide<Record<string, number>>;
  deaths: DeathRec[];
  samples: Sample[];
  factories: PerSide<{ total: number; idleRich: number }>;
  /** Goliaths each side started with (Nomads), on top of those built. */
  startGoliaths?: PerSide<number>;
  /** Everyone `pov` fought (a free-for-all's three; default the duel's one): "they" in the tips is all of them. */
  rivals?: readonly Faction[];
}

/** One actionable tip, chosen by simple rules (the most pressing wins). */
export function pickTip(i: TipInput): string {
  const me = i.pov;
  const rivals = i.rivals ?? [other(me)];
  const them: Faction = rivals[0]!;
  const one = (f: Faction, ...kinds: string[]) =>
    kinds.reduce((s, k) => s + (i.built[f]?.[k] ?? 0), 0);
  // ("they": the enemy's tally, or in a free-for-all every rival's together)
  const n = (f: Faction, ...kinds: string[]) =>
    f === me
      ? one(me, ...kinds)
      : rivals.reduce((s, r) => s + one(r, ...kinds), 0);
  const tips: { score: number; text: string }[] = [];

  const enemyAir = n(them, "wasp", "raptor", "hornet");
  const myAA =
    n(me, "flak-crawler", "raptor", "sam-site") + n(me, "lancer") * 0.5;
  if (enemyAir >= 6 && myAA <= 1)
    tips.push({
      score: 90,
      text: `The enemy fielded ${enemyAir} aircraft; you built ${myAA < 1 ? "almost no" : "barely any"} anti-air. Flak Crawlers, Raptors and SAM Sites shred them.`,
    });

  // the Goliath's tuned answers (GOLIATH.md); its Menders keep it alive and its weapons coming back
  const goliaths =
    n(them, "goliath") +
    rivals.reduce((s, r) => s + (i.startGoliaths?.[r] ?? 0), 0);
  if (goliaths >= 1 && n(me, "rocket-squad", "wasp", "lancer", "hornet") <= 2)
    tips.push({
      score: 80,
      text: `They fielded ${goliaths === 1 ? "a Goliath" : `${goliaths} Goliaths`}. Rocket Squads, Wasps, Lancers and Hornets bring one down; shoot its Menders first.`,
    });

  const mastodons = n(them, "mastodon");
  if (mastodons >= 4 && n(me, "lancer", "wasp", "hornet", "rocket-squad") <= 2)
    tips.push({
      score: 75,
      text: `They built ${mastodons} Mastodons. Rocket Squads, Lancers and Wasps burn through heavy armour.`,
    });

  // robot infantry: splash and Snipers are the answer (Mastodons only scratch them, unless they roll over them)
  const squads = n(them, "trooper", "rocket-squad", "sniper");
  if (squads >= 8 && n(me, "mortar", "hornet", "sniper", "turret") <= 1)
    tips.push({
      score: 72,
      text: `They fielded ${squads} infantry squads. Mortars, Hornets and Sniper Teams tear through robot infantry.`,
    });

  const harvLost = i.deaths.filter(
    (d) => d.faction === me && d.unitKind === "harvester",
  ).length;
  if (harvLost >= 5)
    tips.push({
      score: 70 + harvLost,
      text: `You lost ${harvLost} harvesters. A Turret by the mining line, or a couple of escorts, pays for itself.`,
    });

  const late = i.samples.filter((s) => s.t >= 90);
  const avgHarv = late.length
    ? late.reduce((s, x) => s + (x.harvesters[me] ?? 0), 0) / late.length
    : 4;
  if (i.duration > 240 && avgHarv < 2.5)
    tips.push({
      score: 65,
      text: `You ran about ${Math.max(1, Math.round(avgHarv))} harvester${Math.round(avgHarv) === 1 ? "" : "s"} most of the match. Income wins wars: aim for 4 or more early.`,
    });

  const fac = i.factories[me] ?? { total: 0, idleRich: 0 };
  const idle = fac.total >= 10 ? fac.idleRich / fac.total : 0;
  if (idle > 0.3)
    tips.push({
      score: 60,
      text: `Your factories sat idle with scrap in the bank ${Math.round(idle * 100)}% of the time. Keep a unit queued.`,
    });

  const banked = i.samples.filter((s) => s.t >= 120);
  const avgBank = banked.length
    ? banked.reduce((s, x) => s + (x.bank[me] ?? 0), 0) / banked.length
    : 0;
  if (avgBank > 800)
    tips.push({
      score: 55,
      text: `You sat on ${Math.round(avgBank / 100) * 100} scrap on average. Spend it: add a second Fab Plant or Airpad.`,
    });

  const artillery = i.deaths.filter(
    (d) =>
      d.faction === me &&
      d.buildingKind &&
      (d.killerKind === "mortar" || d.killerKind === "hornet"),
  ).length;
  if (artillery >= 3)
    tips.push({
      score: 50,
      text: `Mortars and Hornets wrecked ${artillery} of your buildings. Wasps catch Mortars; Flak, Raptors and SAMs stop Hornets.`,
    });

  // (a Drop Pod's thump barely counts: Barrages and Sky Hammers are the ones to dodge)
  const struck = i.deaths.filter(
    (d) => d.faction === me && d.unitKind && d.power && d.power !== "droppod",
  ).length;
  if (struck >= 6)
    tips.push({
      score: 48,
      text: `Enemy calldowns destroyed ${struck} of your units. When a red circle appears, select what's inside and move it out: a Barrage takes 2.5 s to land.`,
    });

  const byTowers = i.deaths.filter(
    (d) => d.faction === me && d.unitKind && d.byBuilding,
  ).length;
  if (byTowers >= 8)
    tips.push({
      score: 45,
      text: `Defences killed ${byTowers} of your units. Crack turrets with Mortars or Hornets before you push.`,
    });

  const tech = i.firstBuilt[me]?.["tech-lab"];
  if (i.duration > 420 && (tech === undefined || tech > 360))
    tips.push({
      score: 40,
      text: "No Tech Lab by 6:00. It unlocks Mastodons, Lancers, Mortars, Hornets and Sniper Teams.",
    });

  if (i.won)
    tips.push({
      score: 10,
      text:
        i.difficulty === "hard"
          ? `Won on Hard in ${fmtTime(i.duration)}. Can you do it faster?`
          : "A clean win. Ready to try a harder AI?",
    });
  tips.push({
    score: 5,
    text: "Scout early and build counters: long-press any build button to see what beats what.",
  });
  // (a free-for-all's "they" is every rival together)
  if (rivals.length > 1)
    for (const t of tips)
      t.text = t.text
        .replace(/^The enemy fielded/, "Your rivals fielded")
        .replace(/^They (fielded|built)/, "Your rivals $1");
  // after a win, only a serious problem outranks the congratulations
  const pool = i.won
    ? tips.filter((t) => t.score >= 50 || t.score === 10)
    : tips;
  pool.sort((a, b) => b.score - a.score);
  return pool[0]!.text;
}
