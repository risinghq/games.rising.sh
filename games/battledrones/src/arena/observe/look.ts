import { seenEnemies } from "../../sim/ai/intel";
import { BUILDINGS, UNITS } from "../../sim/balance";
import { isExplored, knownBuildings } from "../../sim/fog";
import { CRATE_NAMES } from "../../sim/objectives";
import type { Faction, World } from "../../sim/types";
import { frameOf } from "../frame";
import { TERRAIN_CHARS } from "./ascii-map";
import { pct } from "./measure";

type Frame = ReturnType<typeof frameOf>;

/** The tiles a look shows, in the side's frame, and what it lists under them. */
class Patch {
  readonly grid: string[][] = [];
  readonly listed: string[] = [];
  constructor(
    readonly x0: number,
    readonly x1: number,
    readonly y0: number,
    readonly y1: number,
  ) {}
  has(fx: number, fy: number): boolean {
    return fx >= this.x0 && fx <= this.x1 && fy >= this.y0 && fy <= this.y1;
  }
  put(fx: number, fy: number, ch: string): void {
    if (this.has(fx, fy)) this.grid[fy - this.y0]![fx - this.x0] = ch;
  }
  /** Mark frame tile (fx, fy) and list it, when it is in the patch. */
  mark(fx: number, fy: number, ch: string, line: string): void {
    if (!this.has(fx, fy)) return;
    this.put(fx, fy, ch);
    this.listed.push(line);
  }
}

function fillTerrain(p: Patch, w: World, side: Faction, fr: Frame): void {
  for (let fy = p.y0; fy <= p.y1; fy++) {
    const row: string[] = [];
    for (let fx = p.x0; fx <= p.x1; fx++) {
      const [tx, ty] = fr.worldTile(fx, fy);
      row.push(
        isExplored(w, side, tx, ty)
          ? (TERRAIN_CHARS[w.terrain[ty * w.width + tx]!] ?? "?")
          : "?",
      );
    }
    p.grid.push(row);
  }
}

function markObjectives(p: Patch, w: World, side: Faction, fr: Frame): void {
  for (const l of w.objectives.uplinks) {
    const [fx, fy] = fr.tile(l.x, l.y);
    const owner = l.owner === side ? "ours" : l.owner ? "theirs" : "neutral";
    p.mark(fx, fy, "U", `U uplink #${l.id} ${fx},${fy} ${owner}`);
  }
  for (const c of w.objectives.crates) {
    const [fx, fy] = fr.tile(c.x, c.y);
    p.mark(
      fx,
      fy,
      "c",
      `c crate #${c.id} ${fx},${fy} ${CRATE_NAMES[c.reward]}`,
    );
  }
}

/** Mark a building's footprint; true when any of it is in the patch. */
function markFootprint(
  p: Patch,
  fx: number,
  fy: number,
  size: number,
  ch: string,
): boolean {
  let any = false;
  for (let dy = 0; dy < size; dy++)
    for (let dx = 0; dx < size; dx++)
      if (p.has(fx + dx, fy + dy)) {
        p.put(fx + dx, fy + dy, ch);
        any = true;
      }
  return any;
}

function markBuildings(p: Patch, w: World, side: Faction, fr: Frame): void {
  for (const b of w.buildings.values()) {
    if (b.faction !== side) continue;
    const { size, hp } = BUILDINGS[b.kind];
    const [fx, fy] = fr.topLeft(b.kind, b.tx, b.ty);
    if (markFootprint(p, fx, fy, size, "B"))
      p.listed.push(
        `B your ${b.kind} #${b.id} ${fx},${fy} (${size}x${size}) ${pct(b.hp, hp)}%`,
      );
  }
  for (const kb of knownBuildings(w, side)) {
    const size = BUILDINGS[kb.kind].size;
    const [fx, fy] = fr.topLeft(kb.kind, kb.tx, kb.ty);
    if (markFootprint(p, fx, fy, size, "E"))
      p.listed.push(
        `E enemy ${kb.kind} #${kb.id} ${fx},${fy} (${size}x${size}, as last seen)`,
      );
  }
}

function markUnits(p: Patch, w: World, side: Faction, fr: Frame): void {
  for (const u of w.units.values()) {
    if (u.faction !== side) continue;
    const [fx, fy] = fr.tile(u.x, u.y);
    const ch = UNITS[u.kind].domain === "air" ? "a" : "o";
    const hp = pct(u.hp, UNITS[u.kind].hp);
    p.mark(fx, fy, ch, `${ch} your ${u.kind} #${u.id} ${fx},${fy} ${hp}%`);
  }
  for (const u of seenEnemies(w, side)) {
    const [fx, fy] = fr.tile(u.x, u.y);
    const ch = UNITS[u.kind].domain === "air" ? "v" : "x";
    const hp = pct(u.hp, UNITS[u.kind].hp);
    p.mark(fx, fy, ch, `${ch} enemy ${u.kind} #${u.id} ${fx},${fy} ${hp}%`);
  }
}

/** The patch drawn with column numbers on top and row numbers down the side. */
function drawPatch(p: Patch, cx: number, cy: number): string[] {
  const pad = String(p.y1).length + 1;
  const out = [
    `LOOK around ${cx},${cy} (x ${p.x0}-${p.x1}, y ${p.y0}-${p.y1})`,
  ];
  let tens = "";
  let units = "";
  for (let fx = p.x0; fx <= p.x1; fx++) {
    if (fx % 10 === 0 && tens.length <= fx - p.x0)
      tens = tens.padEnd(fx - p.x0) + String(fx);
    units += String(fx % 10);
  }
  out.push(" ".repeat(pad) + tens, " ".repeat(pad) + units);
  p.grid.forEach((row, i) =>
    out.push(String(p.y0 + i).padStart(pad - 1) + " " + row.join("")),
  );
  return out;
}

/**
 * A close-up of the tiles within `r` of (x, y) in `side`'s frame: explored
 * terrain ("?" where it has never looked), its own buildings and units, the
 * enemy buildings it remembers and the enemy units it can see now, listed
 * underneath with ids.
 */
export function look(
  w: World,
  side: Faction,
  x: number,
  y: number,
  r = 6,
): string {
  const fr = frameOf(w, side);
  r = Math.max(2, Math.min(12, Math.round(r) || 6));
  const cx = Math.max(0, Math.min(w.width - 1, Math.round(x)));
  const cy = Math.max(0, Math.min(w.height - 1, Math.round(y)));
  const p = new Patch(
    Math.max(0, cx - r),
    Math.min(w.width - 1, cx + r),
    Math.max(0, cy - r),
    Math.min(w.height - 1, cy + r),
  );
  fillTerrain(p, w, side, fr);
  markObjectives(p, w, side, fr);
  markBuildings(p, w, side, fr);
  markUnits(p, w, side, fr);
  return [
    ...drawPatch(p, cx, cy),
    "Legend: B your building, E enemy building, o/a your ground/air unit, x/v enemy ground/air unit, U uplink, c crate, ? unexplored; terrain as in the briefing",
    ...p.listed,
  ].join("\n");
}
