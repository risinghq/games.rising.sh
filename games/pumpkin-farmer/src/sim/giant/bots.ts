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
export function bot(s: State, _ctx: Ctx, P: Policy): Action[] {
  if (P.name === "idle" || !growing(s)) return [];
  const C: Partial<GiantPolicy> = P.giant ?? {},
    g = s.giant,
    d = s.clock.day,
    acts: Action[] = [];
  if (g.stage === "tin") return [{ type: "giant/start" }];
  if (g.transplantDay == null) return [];
  const creak = plants(s).some((p) => p.creaking),
    ease = !!C.respond && creak,
    full = ease && !!C.ease;
  // regime: ease to Light while she creaks; afterwards step back up one notch at a time (a sudden Light -> Heavy swings)
  let want: "light" | "normal" | "heavy" = ease
    ? "light"
    : C.regime || "normal";
  if (!ease && C.stepUp !== false && rankOf(want) - rankOf(g.regime) >= 2)
    want = "normal";
  if (
    want !== g.regime &&
    dialOpen(s) &&
    (ease || d - g.regimeDay >= GT.regimeStepDays)
  )
    acts.push({ type: "giant/regime", regime: want });
  if (s.unlocks.feed) {
    let f: FeedId = C.feed || "none";
    if (fishIn(f) && (s.clock.year < 2 || !s.unlocks.fish))
      f = f === "both" ? "kelp" : "none";
    if (full && fishIn(f)) f = "kelp";
    if (f !== g.feed) acts.push({ type: "giant/feed", feed: f });
  }
  if (s.unlocks.shade && !(has(s, "shadeMotor") && g.motor)) {
    const sh = shadeWant(
      s,
      C.shade ?? false,
      full && C.shade !== false && C.shade !== "never",
    );
    if (sh !== g.shade) acts.push({ type: "giant/shade", on: sh });
  }
  for (const p of plants(s)) {
    if (!alive(p)) continue;
    const t = d - p.setDay,
      lastTape = p.measures.at(-1);
    if (
      s.unlocks.measure &&
      (C.measure ?? 3) > 0 &&
      (!lastTape || d - lastTape.day >= (C.measure ?? 3))
    )
      acts.push({ type: "giant/measure", plot: p.plot });
    if (
      C.treat !== false &&
      ((p.split === "crack" && !p.treated && canAfford(s, GT.treat.cost)) ||
        p.softSpot)
    )
      acts.push({ type: "giant/treat", plot: p.plot });
    if (
      (C.rotate ?? P.name === "balanced") &&
      s.clock.year >= GT.rotateFromYear &&
      !p.rotated &&
      t >= GT.rotateWindow[0] &&
      t <= GT.rotateWindow[1]
    )
      acts.push({ type: "giant/rotate", plot: p.plot });
  }
  if (
    (C.talk ?? P.name === "balanced") &&
    s.unlocks.rituals &&
    hasFruit(g) &&
    !g.talks[weekOf(g, d)]
  )
    acts.push({ type: "giant/talk", phrase: d % 3 });
  // a playing bot answers the onboarding goals the way a player would (so ?jump states don't carry them for months)
  const goal = s.story.goal?.id;
  if (goal === "kelp" && !acts.some((a) => a.type === "giant/feed"))
    acts.push({ type: "giant/feed", feed: g.feed });
  if (
    goal === "rituals" &&
    !acts.some((a) => a.type === "giant/talk") &&
    hasFruit(g)
  )
    acts.push({ type: "giant/talk", phrase: 0 });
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
