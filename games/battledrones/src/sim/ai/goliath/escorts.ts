// Escorts: the army that walks with a Goliath.
import { UNITS } from "../../balance";
import { isLifted } from "../../goliath";
import { type Command, type Faction, type Unit, type World } from "../../types";
import {
  canGetWithin,
  dist,
  moveClassOf,
  passable,
  sideFrame,
} from "../../world";
import type { AiState } from "../commander";
import { AA_COVER, aaWeight } from "../intel";
import { cos, sin } from "../../fmath";
import { value } from "../commander/common";
import { type Plan } from "./memory";
import { type GoliathContext } from "./sites";
import { GOLIATH_AI } from "./tuning";

/**
 * Keep Goliath `g`'s escort: top it up from idle army nearby (some anti-air
 * first once enemy air is about), and send whoever strays back to a post
 * round it. Escorts that can't get there (it's on an island) are let go.
 */
export function keepEscorts(
  w: World,
  faction: Faction,
  s: AiState,
  g: Unit,
  plan: Plan,
  ctx: GoliathContext,
  cmds: Command[],
): void {
  if (isLifted(g) || g.goliath!.lift || plan.phase === "lift") {
    plan.escorts = [];
    return;
  }
  const reachable = (u: Unit) =>
    canGetWithin(
      w,
      moveClassOf(u.kind),
      u.x,
      u.y,
      g.x,
      g.y,
      GOLIATH_AI.post + 1,
    );
  const armyIds = new Set(ctx.army.map((u) => u.id));
  const escorts = plan.escorts
    .map((id) => w.units.get(id))
    .filter(
      (u): u is Unit =>
        !!u &&
        armyIds.has(u.id) &&
        reachable(u) &&
        (!ctx.used.has(u.id) || plan.escorts.includes(u.id)),
    );
  plan.escorts = escorts.map((u) => u.id);
  // home from home: the escort stands down when the Goliath guards the base anyway
  const atHome = ctx.hasHq && dist(g.x, g.y, ctx.hqC.x, ctx.hqC.y) < 10;
  const remote = plan.phase === "hold" && plan.site?.kind !== "front";
  const want = atHome
    ? 0
    : UNITS.goliath.cost * GOLIATH_AI.escort * (remote ? 0.6 : 1);
  if (ctx.threatened && ctx.hasHq) {
    plan.escorts = [];
    return;
  }
  let have = value(escorts);
  const hasAa = escorts.some((u) => aaWeight(UNITS[u.kind]) >= AA_COVER);
  if (have < want) {
    const pool = ctx.army
      // (idle, or on the way to the economy guard: not a wave, not a fight)
      .filter((u) => {
        const o = u.order;
        const free =
          o.type === "idle" ||
          (o.type === "attackMove" &&
            dist(o.x, o.y, ctx.guardPoint.x, ctx.guardPoint.y) < 2);
        return (
          free &&
          !ctx.used.has(u.id) &&
          u.kind !== "mender" &&
          u.kind !== "scout" &&
          u.kind !== "sniper"
        );
      })
      .filter(
        (u) =>
          dist(u.x, u.y, g.x, g.y) <= GOLIATH_AI.escortReach && reachable(u),
      )
      .sort((a, b) => {
        // anti-air first while the escort has none and the enemy flies
        const aa = (u: Unit) =>
          !hasAa && s.seenAir >= 1 && aaWeight(UNITS[u.kind]) >= AA_COVER
            ? 0
            : 1;
        return (
          aa(a) - aa(b) ||
          dist(a.x, a.y, g.x, g.y) - dist(b.x, b.y, g.x, g.y) ||
          a.id - b.id
        );
      });
    for (const u of pool) {
      if (have >= want) break;
      escorts.push(u);
      plan.escorts.push(u.id);
      have += UNITS[u.kind].cost;
    }
  }
  if (escorts.length === 0) return;
  const fr = sideFrame(w, faction);
  const G = fr.toFrame(g);
  escorts.forEach((u, i) => {
    ctx.used.add(u.id);
    if (u.order.type === "attack" || u.autoTargetId !== null) return; // (in a fight: let it)
    const a = (i * 2 * Math.PI) / Math.max(3, escorts.length) + 0.4;
    let post = fr.toWorld({
      x: G.x + sin(a) * GOLIATH_AI.post,
      y: G.y - cos(a) * GOLIATH_AI.post,
    });
    if (
      moveClassOf(u.kind) !== "air" &&
      !passable(w, Math.floor(post.x), Math.floor(post.y), moveClassOf(u.kind))
    )
      post = { x: g.x, y: g.y };
    if (dist(u.x, u.y, post.x, post.y) <= 3.5) return;
    const o = u.order;
    if (
      (o.type === "attackMove" || o.type === "move") &&
      dist(o.x, o.y, post.x, post.y) <= 2
    )
      return;
    cmds.push({
      type: "attackMove",
      faction,
      unitIds: [u.id],
      x: post.x,
      y: post.y,
    });
  });
}
