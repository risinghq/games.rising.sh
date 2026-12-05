import { UNITS } from "../balance";
import { createAiState, type AiState } from "../ai/commander";
import { nearestReachableResource } from "../economy";
import { setupSurvival } from "../modes/survival";
import { makeRules } from "../rules";
import type { Faction, UnitKind, World } from "../types";
import {
  inBounds,
  moveClassOf,
  passable,
  spawnBuilding,
  spawnUnit,
} from "../world";
import { opById } from "./campaign";
import type { OpDef, OpSetup, OpsState } from "./types";

/** The enemy commander for an op (null when nobody commands: waves or no enemy). */
export function opAiState(op: OpDef, seed?: number): AiState | null {
  if (!op.ai || op.ai === "survival") return null;
  return createAiState(op.ai.strategy, op.ai.difficulty, seed, op.ai.tweak);
}

function spreadSpot(
  w: World,
  kind: UnitKind,
  x: number,
  y: number,
  i: number,
): { x: number; y: number } {
  // a loose 3-wide block; ground units nudge onto passable tiles nearby
  const bx = x + ((i % 3) - 1) * 0.9;
  const by = y + Math.floor(i / 3) * 0.9;
  if (UNITS[kind].domain === "air") return { x: bx, y: by };
  const mc = moveClassOf(kind);
  for (let r = 0; r <= 3; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const tx = Math.floor(bx) + dx;
        const ty = Math.floor(by) + dy;
        if (
          inBounds(w, tx, ty) &&
          passable(w, tx, ty, mc) &&
          w.occupancy[ty * w.width + tx] === 0
        )
          return {
            x: tx + (bx - Math.floor(bx)),
            y: ty + (by - Math.floor(by)),
          };
      }
  return { x: bx, y: by };
}

/**
 * Turn a fresh map world into an op (createMapWorld calls this last, when
 * MatchOptions.op is set): rules, the wave director or the enemy base,
 * the op's own setup, and the OpsState that tickOps() evaluates.
 */
export function setupOp(w: World, id: string): void {
  const op = opById(id);
  if (!op) return;
  const player: Faction = "blue";
  const enemy: Faction = "red";
  const st: OpsState = {
    id: op.id,
    player,
    enemy,
    tags: {},
    killed: {},
    lost: {},
    starsLost: 0,
    lastTagDeath: null,
    result: null,
  };
  // rules: mutators for both sides, then the player's bans and income
  const r = makeRules(op.rules?.mutators ?? []);
  if (op.rules?.playerBans)
    r.sideBans = {
      [player]: {
        units: op.rules.playerBans.units ?? [],
        buildings: op.rules.playerBans.buildings ?? [],
      },
    };
  if (
    op.rules?.playerIncome !== undefined ||
    op.rules?.enemyIncome !== undefined
  )
    r.sideIncome = {
      [player]: op.rules.playerIncome ?? 1,
      [enemy]: op.rules.enemyIncome ?? 1,
    };
  r.banLabel = "Disabled in this op";
  if (op.rules?.calldowns === false) r.noCalldowns = true;
  w.rules = r;
  if (op.ai === "survival") setupSurvival(w, op.survival ?? {}, player);
  w.factions[player].scrap = op.scrap ?? r.startScrap;
  const tag = (name: string | undefined, id: number) => {
    if (name) (st.tags[name] ??= []).push(id);
  };
  const helpers: OpSetup = {
    building(faction, kind, tx, ty, t) {
      const b = spawnBuilding(w, kind, faction, tx, ty);
      tag(t, b.id);
      return b.id;
    },
    units(faction, kind, n, x, y, t) {
      const ids: number[] = [];
      for (let i = 0; i < n; i++) {
        const p = spreadSpot(w, kind, x, y, i);
        const u = spawnUnit(w, kind, faction, p.x, p.y);
        if (kind === "harvester") {
          const f = nearestReachableResource(w, u.x, u.y, u.faction);
          if (f)
            u.order = {
              type: "harvest",
              fieldX: f.x,
              fieldY: f.y,
              phase: "toField",
            };
        }
        tag(t, u.id);
        ids.push(u.id);
      }
      return ids;
    },
    removeUnits(faction, kind) {
      for (const u of [...w.units.values()])
        if (u.faction === faction && u.kind === kind) w.units.delete(u.id);
    },
  };
  op.setup?.(w, helpers);
  w.ops = st;
}
