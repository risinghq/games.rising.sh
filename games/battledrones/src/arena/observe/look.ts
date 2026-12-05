import { seenEnemies } from "../../sim/ai/intel";
import { BUILDINGS, UNITS } from "../../sim/balance";
import { isExplored, knownBuildings } from "../../sim/fog";
import { CRATE_NAMES } from "../../sim/objectives";
import type { Faction, World } from "../../sim/types";
import { frameOf } from "../frame";
import { TERRAIN_CHARS } from "./ascii-map";
import { pct } from "./measure";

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
  const x0 = Math.max(0, cx - r);
  const x1 = Math.min(w.width - 1, cx + r);
  const y0 = Math.max(0, cy - r);
  const y1 = Math.min(w.height - 1, cy + r);
  const grid: string[][] = [];
  for (let fy = y0; fy <= y1; fy++) {
    const row: string[] = [];
    for (let fx = x0; fx <= x1; fx++) {
      const [tx, ty] = fr.worldTile(fx, fy);
      row.push(
        isExplored(w, side, tx, ty)
          ? (TERRAIN_CHARS[w.terrain[ty * w.width + tx]!] ?? "?")
          : "?",
      );
    }
    grid.push(row);
  }
  const put = (fx: number, fy: number, ch: string) => {
    if (fx >= x0 && fx <= x1 && fy >= y0 && fy <= y1)
      grid[fy - y0]![fx - x0] = ch;
  };
  const listed: string[] = [];
  const inPatch = (fx: number, fy: number) =>
    fx >= x0 && fx <= x1 && fy >= y0 && fy <= y1;
  for (const l of w.objectives.uplinks) {
    const [fx, fy] = fr.tile(l.x, l.y);
    if (!inPatch(fx, fy)) continue;
    put(fx, fy, "U");
    listed.push(
      `U uplink #${l.id} ${fx},${fy} ${l.owner === side ? "ours" : l.owner ? "theirs" : "neutral"}`,
    );
  }
  for (const c of w.objectives.crates) {
    const [fx, fy] = fr.tile(c.x, c.y);
    if (!inPatch(fx, fy)) continue;
    put(fx, fy, "c");
    listed.push(`c crate #${c.id} ${fx},${fy} ${CRATE_NAMES[c.reward]}`);
  }
  for (const b of w.buildings.values()) {
    if (b.faction !== side) continue;
    const size = BUILDINGS[b.kind].size;
    const [fx, fy] = fr.topLeft(b.kind, b.tx, b.ty);
    let any = false;
    for (let dy = 0; dy < size; dy++)
      for (let dx = 0; dx < size; dx++)
        if (inPatch(fx + dx, fy + dy)) {
          put(fx + dx, fy + dy, "B");
          any = true;
        }
    if (any)
      listed.push(
        `B your ${b.kind} #${b.id} ${fx},${fy} (${size}x${size}) ${pct(b.hp, BUILDINGS[b.kind].hp)}%`,
      );
  }
  for (const kb of knownBuildings(w, side)) {
    const size = BUILDINGS[kb.kind].size;
    const [fx, fy] = fr.topLeft(kb.kind, kb.tx, kb.ty);
    let any = false;
    for (let dy = 0; dy < size; dy++)
      for (let dx = 0; dx < size; dx++)
        if (inPatch(fx + dx, fy + dy)) {
          put(fx + dx, fy + dy, "E");
          any = true;
        }
    if (any)
      listed.push(
        `E enemy ${kb.kind} #${kb.id} ${fx},${fy} (${size}x${size}, as last seen)`,
      );
  }
  for (const u of w.units.values()) {
    if (u.faction !== side) continue;
    const [fx, fy] = fr.tile(u.x, u.y);
    if (!inPatch(fx, fy)) continue;
    put(fx, fy, UNITS[u.kind].domain === "air" ? "a" : "o");
    listed.push(
      `${UNITS[u.kind].domain === "air" ? "a" : "o"} your ${u.kind} #${u.id} ${fx},${fy} ${pct(u.hp, UNITS[u.kind].hp)}%`,
    );
  }
  for (const u of seenEnemies(w, side)) {
    const [fx, fy] = fr.tile(u.x, u.y);
    if (!inPatch(fx, fy)) continue;
    put(fx, fy, UNITS[u.kind].domain === "air" ? "v" : "x");
    listed.push(
      `${UNITS[u.kind].domain === "air" ? "v" : "x"} enemy ${u.kind} #${u.id} ${fx},${fy} ${pct(u.hp, UNITS[u.kind].hp)}%`,
    );
  }
  const pad = String(y1).length + 1;
  const out = [`LOOK around ${cx},${cy} (x ${x0}-${x1}, y ${y0}-${y1})`];
  let tens = "";
  let units = "";
  for (let fx = x0; fx <= x1; fx++) {
    if (fx % 10 === 0 && tens.length <= fx - x0)
      tens = tens.padEnd(fx - x0) + String(fx);
    units += String(fx % 10);
  }
  out.push(" ".repeat(pad) + tens, " ".repeat(pad) + units);
  grid.forEach((row, i) =>
    out.push(String(y0 + i).padStart(pad - 1) + " " + row.join("")),
  );
  out.push(
    "Legend: B your building, E enemy building, o/a your ground/air unit, x/v enemy ground/air unit, U uplink, c crate, ? unexplored; terrain as in the briefing",
  );
  out.push(...listed);
  return out.join("\n");
}
