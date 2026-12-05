// Cards: pollination, cull, Crier.
import { next, gauss, chance, shuffle } from "../rng.js";
import { fill, own } from "../util.js";
import { LINES, line } from "../story.js";
import { fireNow } from "../events.js";
import { has } from "../economy.js";
import * as gen from "../genetics.js";
import { CL } from "../lines-giant.js";
import type { State, Ctx } from "../types.js";
import type { GiantPlant } from "../state.js";
import type { Genome } from "../state.js";
import { consequence } from "./consequence.js";
import { CAT, GC, GL, GT } from "./ctx.js";
import { beesOut, setChanceOf } from "./odds.js";
import { mainAlive } from "./plants.js";
import { moonInfo } from "./rituals.js";
import { rivalBoasts, tape } from "./weight.js";

// ------------------------------------------------------------ cards
export interface Father {
  id: string;
  label: string;
  sub: string;
  W?: number;
}
function fathers(s: State, p: GiantPlant) {
  const DL = CL.dawn,
    out: Father[] = [
      { id: "open", label: DL.bees, sub: consequence(s, "dawn", "open") },
      { id: "self", label: DL.paws, sub: consequence(s, "dawn", "self") },
    ];
  for (const pk of s.genetics.pollen)
    out.push({
      id: `cross:${pk.id}`,
      label: line(s, GC.cross[0] ?? "", { pack: pk.name }),
      sub: consequence(s, "dawn", "cross"),
      W: pk.W,
    });
  const o = p.plot === 1 ? s.giant.plot2 : s.giant;
  if (
    o &&
    o.stage !== "tin" &&
    o.flowerDay != null &&
    o.seed.short === p.seed.short
  )
    out.push({
      id: "sib",
      label: GC.sib[0] ?? "",
      sub: consequence(s, "dawn", "cross"),
    });
  return out;
}
export function pollinateCard(s: State, ctx: Ctx, p: GiantPlant) {
  const f = s.weather.f,
    bees = beesOut(f),
    moon = moonInfo(s),
    F = fathers(s, p),
    DL = CL.dawn;
  const last = p.dawn >= GT.beesAfterDawns - 1;
  const best = F.flatMap((x) => (x.W ? [{ id: x.id, W: x.W }] : [])).sort(
    (a, b) => b.W - a.W,
  )[0];
  const choices = [
    ...F.map(({ W, ...c }) => c),
    {
      id: "wait",
      label: DL.wait,
      sub: last ? DL.lastSub : consequence(s, "dawn", "wait"),
    },
  ];
  const first = p.dawn === 0 && !p.fails;
  ctx.card({
    kind: "pollinate",
    data: {
      plot: p.plot,
      title: GC.dawn,
      eyebrow: line(s, GC.pollinateEyebrow, {
        n: p.dawn + 1,
        max: GT.beesAfterDawns,
      }),
      speaker: "moss",
      text:
        (s.clock.year > 1 && first ? DL.moss[0] + " " : "") +
        (first ? DL.text : DL.textAgain),
      aside: moon.full
        ? DL.moonFull
        : fill(DL.moon, { n: Math.max(1, Math.round(moon.fromFull)) }),
      dawn: p.dawn + 1,
      fog: f,
      foggy: bees < GT.set.beesShown[0],
      bees,
      setChance: setChanceOf(f, "open"),
      chances: { open: setChanceOf(f, "open"), paws: GT.set.paws },
      moon,
      choices,
      defaultChoice: best ? best.id : "open",
    },
  });
}
export interface FatherPick {
  kind: string;
  name: string;
  genome?: Genome;
  line?: string;
  pack?: string;
}
export function fatherFor(s: State, p: GiantPlant, choice: string): FatherPick {
  // [C] year 1's "your own paws" brushes pollen from the patch's other flowers: the line (self) is a year-2 choice (plan §3.12)
  if (choice === "self" && s.clock.year === 1)
    return { kind: "open", name: "paws" };
  if (choice === "self") return { kind: "self", name: "self" };
  if (choice === "sib") {
    const o = p.plot === 1 ? s.giant.plot2 : s.giant;
    return o
      ? { kind: "sib", name: "sib", genome: o.genome }
      : { kind: "open", name: "open" };
  }
  if (choice.startsWith("cross:")) {
    // the other plot's card may have used this pack first (both cards can be up at once): take the best one left
    const pk =
      s.genetics.pollen.find((x) => x.id === choice.slice(6)) ||
      s.genetics.pollen.slice().sort((a, b) => b.W - a.W)[0];
    if (pk)
      return {
        kind: "cross",
        name: pk.name,
        line: pk.line,
        genome: pk.genome,
        pack: pk.id,
      };
  }
  return { kind: "open", name: "open" };
}
export function setFruit(
  s: State,
  ctx: Ctx,
  p: GiantPlant,
  father: FatherPick,
  bees = false,
) {
  const d = s.clock.day,
    rng = ctx.rng("giant"),
    g = s.giant;
  if (father.pack)
    s.genetics.pollen = s.genetics.pollen.filter((x) => x.id !== father.pack);
  const { pack, ...fa } = father;
  Object.assign(p, {
    setDay: d,
    t: 0,
    stage: "set",
    father: fa,
    hat: !!g.hat,
    moon: moonInfo(s, d).fromFull,
    cullDay: d + GT.cullAfter,
  });
  const P = GT.preSet,
    n = Math.max(1, p.pre.days);
  const preSet =
    P.base + (P.water * p.pre.good) / n + (P.kelp * p.pre.kelp) / n;
  p.secret.potEff =
    gen.potentialEff(p.genome) *
    p.secret.vigor *
    preSet *
    (has(s, "cables") ? GT.cablesPot : 1);
  p.secret.rhoZ = gauss(rng);
  p.secret.cavityU = next(rng);
  ctx.emit({ type: "giant/set", plot: p.plot, father: fa.kind });
  const how =
    fa.name === "paws"
      ? "Your own paws did it"
      : (own(
          {
            open: "The Cove's bees did the rest",
            self: "Her own pollen",
            sib: "Her sister did the honours",
            cross: `${fa.name} pollen`,
          },
          fa.kind,
        ) ?? "");
  // the first time, the SHE TOOK! banner says it (firsts.js); later years keep the toast
  if (s.firsts?.career?.took)
    ctx.emit({
      type: "toast",
      text: bees ? GL.bees : line(s, GL.took, { father: how }),
      cls: "good",
    });
  ctx.emit({ type: "sound", name: "plink" });
}
export function cullCard(s: State, ctx: Ctx, p: GiantPlant) {
  const rng = ctx.rng("giant"),
    g = s.giant;
  let twins = false;
  if (chance(rng, CAT.twin_fruit.chance)) twins = fireNow(s, ctx, "twin_fruit");
  const opt = (id: string, [label = "", sub]: readonly string[]) => ({
    id,
    label,
    sub,
  });
  const choices = [
    opt("safe", GC.safe),
    opt("stump", GC.stump),
    opt("round", GC.round),
  ];
  if (twins) choices.push(opt("twins", GC.twinsC));
  const names = shuffle(
    rng,
    LINES.giantNames.filter((n) => n !== g.history.at(-1)?.name),
  );
  ctx.card({
    kind: "cull",
    data: {
      plot: p.plot,
      title: GC.cull,
      eyebrow: GC.cullEyebrow,
      speaker: "vance",
      text: s.clock.year > 1 || p.plot === 2 ? LINES.vance.cull : null,
      choices,
      defaultChoice: "safe",
      names,
      nameMax: GT.nameMax,
      twins,
      color: p.color,
      shape: p.shape,
    },
  });
}
export function crierCard(s: State, ctx: Ctx) {
  const p = mainAlive(s);
  if (!p) return;
  const last = p.measures.at(-1),
    est = last && s.clock.day - last.day <= 7 ? p.est : tape(s, p).est;
  const boasts = rivalBoasts(s, ctx);
  ctx.card({
    kind: "crier",
    data: {
      title: GC.crier,
      eyebrow: GC.crierEyebrow,
      speaker: "edna",
      text: LINES.edna.crier,
      judges: GC.judges,
      est,
      boasts,
      choices: [
        {
          id: "tell",
          label: line(s, CL.crier.tell[0] ?? "", { est: estText(est) }),
          sub: consequence(s, "crier", "tell"),
        },
        {
          id: "secret",
          label: CL.crier.secret[0] ?? "",
          sub: consequence(s, "crier", "secret"),
        },
      ],
      defaultChoice: "secret",
    },
  });
}
// "est. 1,2?? lb": hundreds shown; the last two digits are always ?? (the hidden-weight motif)
export function estText(est: number | null | undefined) {
  if (est == null || !(est > 0)) return "est. ???? lb";
  if (est < 100) return "est. under 100 lb"; // Edna's first tape (Aug 1) should still read as a number
  const h = String(Math.floor(est / 100));
  return `est. ${h.length > 1 ? h.slice(0, -1) + "," + h.slice(-1) : h}?? lb`;
}
