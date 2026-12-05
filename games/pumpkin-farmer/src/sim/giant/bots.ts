// Bots (design §14).
import { has, canAfford } from "../economy.js";
import type { State, Ctx, Policy, GiantPolicy, Card } from "../types.js";
import type { FeedId } from "../state.js";
import type { Action } from "../action.js";
import { GT, growing, rankOf } from "./ctx.js";
import { fishIn } from "./model.js";
import { alive, hasFruit, plants } from "./plants.js";
import { weekOf } from "./rituals.js";
import { dialOpen } from "./tape.js";

// ------------------------------------------------------------ bots (design §14): balanced / novice / greedy / cautious
// Policy giant fields: { regime, feed, shade: 'forecast' | true | false, respond (ease to Light while she creaks),
//   ease (also shade up and no fish while she creaks), stepUp (return one notch at a time; default true), measure (every
//   n days), talk, rotate, treat }.
const shadeWant = (s: State, mode: string | boolean, ease: boolean) => {
  if (ease) return true;
  if (mode === true || mode === "always") return true;
  if (mode === "forecast")
    return !!s.weather.heat || !!s.weather.forecast?.[0]?.heat;
  return false;
};
/** What a bot's rules read: the policy's giant settings and how she is doing. */
interface Look {
  s: State;
  P: Policy;
  C: Partial<GiantPolicy>;
  /** Ease to Light while she creaks. */
  ease: boolean;
  /** Ease also shades up and drops the fish. */
  full: boolean;
}

/** A bot rule: the actions it takes now, given those the earlier rules took. */
type Rule = (x: Look, taken: readonly Action[]) => Action[];

/** Ease to Light while she creaks; afterwards step back up one notch at a time (a sudden Light -> Heavy swings). */
const regimeRule: Rule = ({ s, C, ease }) => {
  const g = s.giant;
  let want: "light" | "normal" | "heavy" = ease
    ? "light"
    : C.regime || "normal";
  if (!ease && C.stepUp !== false && rankOf(want) - rankOf(g.regime) >= 2)
    want = "normal";
  const due = ease || s.clock.day - g.regimeDay >= GT.regimeStepDays;
  return want !== g.regime && dialOpen(s) && due
    ? [{ type: "giant/regime", regime: want }]
    : [];
};

const feedRule: Rule = ({ s, C, full }) => {
  if (!s.unlocks.feed) return [];
  let f: FeedId = C.feed || "none";
  if (fishIn(f) && (s.clock.year < 2 || !s.unlocks.fish))
    f = f === "both" ? "kelp" : "none";
  if (full && fishIn(f)) f = "kelp";
  return f !== s.giant.feed ? [{ type: "giant/feed", feed: f }] : [];
};

const shadeRule: Rule = ({ s, C, full }) => {
  const g = s.giant;
  if (!s.unlocks.shade || (has(s, "shadeMotor") && g.motor)) return [];
  const on = shadeWant(
    s,
    C.shade ?? false,
    full && C.shade !== false && C.shade !== "never",
  );
  return on !== g.shade ? [{ type: "giant/shade", on }] : [];
};

/** The care each living plant is due: a tape, a treatment, a quarter turn. */
const plantRule: Rule = ({ s, P, C }) => {
  const d = s.clock.day;
  const acts: Action[] = [];
  for (const p of plants(s)) {
    if (!alive(p)) continue;
    const t = d - p.setDay;
    const lastTape = p.measures.at(-1);
    const every = C.measure ?? 3;
    if (
      s.unlocks.measure &&
      every > 0 &&
      (!lastTape || d - lastTape.day >= every)
    )
      acts.push({ type: "giant/measure", plot: p.plot });
    const needsTreating =
      (p.split === "crack" && !p.treated && canAfford(s, GT.treat.cost)) ||
      p.softSpot;
    if (C.treat !== false && needsTreating)
      acts.push({ type: "giant/treat", plot: p.plot });
    const rotates = C.rotate ?? P.name === "balanced";
    if (
      rotates &&
      s.clock.year >= GT.rotateFromYear &&
      !p.rotated &&
      t >= GT.rotateWindow[0] &&
      t <= GT.rotateWindow[1]
    )
      acts.push({ type: "giant/rotate", plot: p.plot });
  }
  return acts;
};

const talkRule: Rule = ({ s, P, C }) => {
  const g = s.giant;
  const d = s.clock.day;
  const talks = C.talk ?? P.name === "balanced";
  return talks && s.unlocks.rituals && hasFruit(g) && !g.talks[weekOf(g, d)]
    ? [{ type: "giant/talk", phrase: d % 3 }]
    : [];
};

/** A playing bot answers the onboarding goals the way a player would (so ?jump states don't carry them for months). */
const goalRule: Rule = ({ s }, taken) => {
  const g = s.giant;
  const goal = s.story.goal?.id;
  if (goal === "kelp" && !taken.some((a) => a.type === "giant/feed"))
    return [{ type: "giant/feed", feed: g.feed }];
  if (
    goal === "rituals" &&
    !taken.some((a) => a.type === "giant/talk") &&
    hasFruit(g)
  )
    return [{ type: "giant/talk", phrase: 0 }];
  return [];
};

const RULES: readonly Rule[] = [
  regimeRule,
  feedRule,
  shadeRule,
  plantRule,
  talkRule,
  goalRule,
];

export function bot(s: State, _ctx: Ctx, P: Policy): Action[] {
  if (P.name === "idle" || !growing(s)) return [];
  if (s.giant.stage === "tin") return [{ type: "giant/start" }];
  if (s.giant.transplantDay == null) return [];
  const C: Partial<GiantPolicy> = P.giant ?? {};
  const ease = !!C.respond && plants(s).some((p) => p.creaking);
  const look: Look = { s, P, C, ease, full: ease && !!C.ease };
  const acts: Action[] = [];
  for (const rule of RULES) acts.push(...rule(look, acts));
  return acts;
}

// [C] How a bot answers the giant's cards (bots.js wraps every policy's answer with it; a policy's own answer goes first).
//   P.moving: 'now' (this morning, the card's default) | 'best' (the lowest fog on the card) | 'worst' (the highest)
//   P.dawn (year 1): 'bees' (the default) | 'read' (bees when they're all out, else paws) | 'paws' | 'clear' (wait for the bees)
export function botChoice(c: Card, s: State, P: Policy): string | undefined {
  if (c.kind === "moving" && P.moving && P.moving !== "now") {
    const fs = c.data.fc,
      pick = P.moving === "worst" ? Math.max(...fs) : Math.min(...fs);
    return String(Math.max(0, fs.indexOf(pick)));
  }
  // (year 1 only: from year 2 the dawn card is the breeding plan's (a cross, a sib or the card's default father), and a
  // bot reading the bees there would self her in every fog)
  if (
    c.kind === "pollinate" &&
    P.dawn &&
    P.dawn !== "bees" &&
    s.clock.year === 1
  ) {
    const many = c.data.bees >= GT.set.beesShown[0],
      last = c.data.dawn >= GT.beesAfterDawns;
    if (P.dawn === "paws") return "self";
    if (P.dawn === "read") return many ? "open" : "self";
    if (P.dawn === "clear") return many || last ? "open" : "wait";
  }
  return undefined;
}
