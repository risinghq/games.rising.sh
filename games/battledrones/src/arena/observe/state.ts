import { BUILDINGS, POWERS, TICK_RATE, UNITS } from "../../sim/balance";
import { seenEnemies } from "../../sim/ai/intel";
import { isVisible, knownBuildings } from "../../sim/fog";
import { CRATE_NAMES } from "../../sim/objectives";
import { GOLIATH_WEAPONS, isLifted, weaponReady } from "../../sim/goliath";
import { unitSeenBy } from "../../sim/infantry";
import { POWER_KINDS, POWER_NAMES, powerBlocker } from "../../sim/powers";
import { isStunned } from "../../sim/stun";
import type { Faction, Unit, UnitKind, World } from "../../sim/types";
import { frameOf, type Frame } from "../frame";
import { byPos, pct, secs } from "./measure";
import type {
  KnownEnemyBuilding,
  Observation,
  OwnBuilding,
  OwnUnit,
  SeenEnemy,
} from "./types";

/** Kind order for unit groups: the balance table's. */
const KIND_ORDER = Object.keys(UNITS) as UnitKind[];

function orderText(w: World, fr: Frame, u: Unit): string {
  const o = u.order;
  const p = (x: number, y: number) => fr.tile(x, y).join(",");
  switch (o.type) {
    case "idle":
      return "idle";
    case "move":
      return `move ${p(o.x, o.y)}`;
    case "attackMove":
      return `attack-move ${p(o.x, o.y)}`;
    case "attack": {
      // (a target that slipped back into the fog isn't named: the side can't see it)
      const t = w.units.get(o.targetId);
      const seen = t
        ? unitSeenBy(w, u.faction, t)
        : w.fog[u.faction].known.has(o.targetId) ||
          w.buildings.get(o.targetId)?.faction === u.faction;
      return seen ? `attack #${o.targetId}` : "attack (target out of sight)";
    }
    case "harvest": {
      const [fx, fy] = fr.tile(o.fieldX + 0.5, o.fieldY + 0.5);
      const phase = {
        toField: "to field",
        harvesting: "harvesting",
        toBase: "returning",
        unloading: "unloading",
      }[o.phase];
      return `harvest ${fx},${fy} ${phase}`;
    }
    case "board":
      return `boarding #${o.carrierId}`;
    case "unload":
      return `dropping at ${p(o.x, o.y)}`;
    case "lift":
      return `lifting #${o.goliathId}`;
  }
}

export function observeState(w: World, side: Faction): Observation {
  const fr = frameOf(w, side);
  const f = w.factions[side];
  const own = (x: number, y: number) => fr.tile(x, y);

  const buildings: OwnBuilding[] = [];
  for (const b of w.buildings.values()) {
    if (b.faction !== side) continue;
    const [x, y] = fr.topLeft(b.kind, b.tx, b.ty);
    buildings.push({
      id: b.id,
      kind: b.kind,
      x,
      y,
      hp: pct(b.hp, BUILDINGS[b.kind].hp),
      queue: b.queue.map((q) => ({ kind: q.kind, secs: secs(q.remaining) })),
      rally: b.rally ? own(b.rally.x, b.rally.y) : null,
      stunned: isStunned(w, b.id),
    });
  }
  buildings.sort(byPos);

  const units: OwnUnit[] = [];
  for (const u of w.units.values()) {
    if (u.faction !== side) continue;
    const [x, y] = own(u.x, u.y);
    const extra: string[] = [];
    if (u.kind === "harvester" && u.cargo >= 1)
      extra.push(`cargo ${Math.round(u.cargo)}`);
    if (u.passengers?.length)
      extra.push(
        `carrying ${u.passengers.map((p) => `${p.kind} #${p.id}`).join(", ")}`,
      );
    if (u.goliath) {
      const g = u.goliath;
      extra.push(
        `mode ${g.mode}${g.modeTicks ? ` (${secs(g.modeTicks)}s)` : ""}`,
      );
      if (g.lift) {
        const l = g.lift;
        extra.push(
          `${l.phase === "carrying" ? "airborne" : "hooking"} with ${l.carriers.map((id) => `#${id}`).join(",")}${l.dest ? ` to ${own(l.dest.x, l.dest.y).join(",")}` : " hovering"}${l.setDown ? " (landing)" : ""}`,
        );
      }
      extra.push(
        `weapons ready: ${GOLIATH_WEAPONS.filter((k) => weaponReady(u, k)).join(",") || "none"}`,
      );
      if (g.queue.length)
        extra.push(
          `queue ${g.queue.map((q, i) => (i === 0 ? `${q.kind}(${secs(q.remaining)}s)` : q.kind)).join(",")}${g.mode !== "anchored" || g.lift ? " (paused until anchored)" : ""}`,
        );
      if (g.rally) extra.push(`rally ${own(g.rally.x, g.rally.y).join(",")}`);
    }
    if (isStunned(w, u.id)) extra.push("EMP-stunned");
    units.push({
      id: u.id,
      kind: u.kind,
      x,
      y,
      hp: pct(u.hp, UNITS[u.kind].hp),
      order: orderText(w, fr, u),
      rank: u.rank,
      extra,
    });
  }
  units.sort(
    (a, b) =>
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || byPos(a, b),
  );

  const enemies: SeenEnemy[] = seenEnemies(w, side).map((u) => {
    const [x, y] = own(u.x, u.y);
    return {
      id: u.id,
      kind: u.kind,
      x,
      y,
      hp: pct(u.hp, UNITS[u.kind].hp),
      rank: u.rank,
      ...(u.goliath ? { airborne: isLifted(u) } : {}),
    };
  });
  enemies.sort(byPos);

  const enemyBuildings: KnownEnemyBuilding[] = knownBuildings(w, side).map(
    (kb) => {
      const [x, y] = fr.topLeft(kb.kind, kb.tx, kb.ty);
      const size = BUILDINGS[kb.kind].size;
      let inSight = false;
      for (let dy = 0; dy < size && !inSight; dy++)
        for (let dx = 0; dx < size && !inSight; dx++)
          inSight = isVisible(w, side, kb.tx + dx, kb.ty + dy);
      const b = inSight ? w.buildings.get(kb.id) : undefined;
      return {
        id: kb.id,
        kind: kb.kind,
        x,
        y,
        hp: b ? pct(b.hp, BUILDINGS[b.kind].hp) : null,
      };
    },
  );
  enemyBuildings.sort(byPos);

  const s = side === "blue" ? 1 : -1;
  const uplinks = w.objectives.uplinks.map((l) => {
    const [x, y] = own(l.x, l.y);
    return {
      id: l.id,
      x,
      y,
      owner:
        l.owner === side
          ? ("ours" as const)
          : l.owner
            ? ("theirs" as const)
            : null,
      bar: Math.round(l.progress * s),
      contested: l.contested,
      taking:
        l.pushing === side
          ? ("us" as const)
          : l.pushing
            ? ("enemy" as const)
            : null,
      infantryOnly: !!l.infantryOnly,
      crewed: !!l.crewed,
    };
  });
  uplinks.sort(byPos);

  const crates = w.objectives.crates.map((c) => {
    const [x, y] = own(c.x, c.y);
    return {
      id: c.id,
      x,
      y,
      reward: CRATE_NAMES[c.reward],
      landsIn: secs(c.landTick - w.tick),
      expiresIn: secs(c.expireTick - w.tick),
    };
  });
  crates.sort(byPos);

  const strikes = w.powers.active.map((c) => {
    const [x, y] = own(c.x, c.y);
    const last = c.shells.length
      ? c.shells[c.shells.length - 1]!.tick
      : c.landTick;
    return {
      id: c.id,
      ours: c.faction === side,
      power: POWER_NAMES[c.power],
      x,
      y,
      radius: c.radius,
      landsIn: secs(Math.min(c.landTick, last) - w.tick),
    };
  });

  const powers = POWER_KINDS.map((p) => {
    const why = powerBlocker(w, side, p);
    return {
      name: p,
      cost: p === "hammer" ? 0 : POWERS[p].cost,
      status: why ?? "ready",
    };
  });

  const wrecks = w.wrecks
    .filter((k) => isVisible(w, side, Math.floor(k.x), Math.floor(k.y)))
    .map((k) => {
      const [x, y] = own(k.x, k.y);
      return { id: k.id, x, y, value: Math.round(k.value), hot: k.hot > 0 };
    })
    .sort(byPos)
    .map(({ x, y, value, hot }) => ({ x, y, value, hot }));

  const pend = f.pending;
  return {
    side,
    tick: w.tick,
    scrap: Math.floor(f.scrap),
    meter: Math.floor(w.powers.meter[side]),
    pending: pend
      ? {
          kind: pend.kind,
          pct: Math.min(
            100,
            Math.round(
              100 *
                (1 -
                  pend.remaining /
                    (BUILDINGS[pend.kind].buildTime * TICK_RATE)),
            ),
          ),
          secs: secs(pend.remaining),
          ready: pend.ready,
        }
      : null,
    buildings,
    units,
    enemies,
    enemyBuildings,
    uplinks,
    crates,
    strikes,
    powers,
    wrecks,
    winner: w.winner,
  };
}
