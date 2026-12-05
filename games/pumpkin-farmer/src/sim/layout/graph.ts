// The path graph families and the farmer walk on.
import { PICK_X, ROWS, aisleZ, type PathNode, type Pt } from "./geometry.js";
import { ROAD } from "./road.js";

// ---------------------------------------------------------------- path graph
// Families and the farmer walk on this graph (the prototype's PATHS plus the patch aisles).
const N: Record<string, PathNode> = {};
const node = (id: string, x: number, z: number) => (N[id] = { id, x, z });
const E: [string, string][] = [];
const edge = (a: string, b: string) => E.push([a, b]);

// the lane's footpath, west (in the fog) to the patch's east path (the beach road runs north past its end)
node("west", -21, ROAD.walk);
const LANE: [string, number][] = [
  ["lot", -18.5],
  ["l_giant", -15.5],
  ["l_barn", -14],
  ["l_patchW", -10.6],
  ["l_hay", -8.2],
  ["l_stand", -6.25],
  ["l_gate", -0.8],
  ["l_maze", 4.3],
  ["l_patchE", 7.4],
];
LANE.forEach(([id, x]) => node(id, x, ROAD.walk));
edge("west", "lot");
LANE.slice(1).forEach(([id], i) => edge(LANE[i]![0], id));
// stand, corral, barn, maze, hay fort, hives, beach
node("stand", -5, -6.5);
edge("l_stand", "stand");
node("corral", -3, -6.3);
edge("stand", "corral");
edge("l_stand", "corral");
node("barn", -14, -11.2);
edge("l_barn", "barn");
node("maze", 4.3, -7.6);
edge("l_maze", "maze");
node("hayfort", -8.2, -10.6);
edge("l_hay", "hayfort");
// the farmer's back way: out behind the stand, past the hay fort to the barn door (half the lane's way round)
node("standBack", -1.9, -9.3);
edge("corral", "standBack");
edge("standBack", "hayfort");
edge("hayfort", "barn");
node("hives", -6.0, -15.0);
edge("hayfort", "hives");
node("beach", 9.4, 3.9); // (edge from the patch's east path below, south of the beach lot)
node("kelp", 9.9, 4.7);
edge("beach", "kelp");
// giant corner and the weigh station
node("g_s", -15.5, 4.6);
edge("l_giant", "g_s");
node("g_sw", -18.6, 4.6);
node("g_se", -12.4, 4.6);
node("g_view", -12.4, 9);
node("g_ne", -12.4, 13.4);
node("g_n", -15.5, 13.4);
node("g_nw", -18.6, 13.4);
edge("g_s", "g_sw");
edge("g_s", "g_se");
edge("g_se", "g_view");
edge("g_view", "g_ne");
edge("g_ne", "g_n");
edge("g_n", "g_nw");
edge("g_nw", "g_sw");
node("scale", -15.5, 15.5);
edge("g_n", "scale");
// patch: gate onto the headland, then a ladder of aisles between the west (x = -10.6) and east (x = 7.4) paths
node("gate", -0.8, -3.4); // where cars drop families off (no crossing: the little gate is the way out)
node("sgate", -6.25, -3.4);
edge("l_stand", "sgate"); // its crossing is west of where the cars stop
for (let r = 0; r < ROWS.count; r++) {
  const z = aisleZ(r);
  node(`aw${r}`, -10.6, z);
  node(`ae${r}`, 7.4, z);
  PICK_X.forEach((x, k) => node(`p${r}_${k}`, x, z));
  edge(`aw${r}`, `p${r}_0`);
  for (let k = 0; k < PICK_X.length - 1; k++)
    edge(`p${r}_${k}`, `p${r}_${k + 1}`);
  edge(`p${r}_${PICK_X.length - 1}`, `ae${r}`);
  if (r > 0) {
    edge(`aw${r - 1}`, `aw${r}`);
    edge(`ae${r - 1}`, `ae${r}`);
  }
}
edge("l_patchW", "aw0");
edge("l_patchE", "ae0");
edge("ae3", "beach");
edge("gate", "p0_2");
edge("gate", "p0_3");
edge("sgate", "p0_1");
node("backW", -10.6, 14.4);
node("backE", 7.4, 14.4);
edge(`aw${ROWS.count - 1}`, "backW");
edge(`ae${ROWS.count - 1}`, "backE");
edge("backW", "backE");

export const NODES = N;
export const EDGES = E;
// Every edge names two nodes built above; a typo is a load-time error, not a NaN route.
export const nodeAt = (id: string) => {
  const n = N[id];
  if (!n) throw new Error(`layout: no node ${id}`);
  return n;
};
const ADJ: Record<string, [string, number][]> = {};
for (const [a, b] of E) {
  const d = Math.hypot(nodeAt(a).x - nodeAt(b).x, nodeAt(a).z - nodeAt(b).z);
  (ADJ[a] ||= []).push([b, d]);
  (ADJ[b] ||= []).push([a, d]);
}

// Shortest route between two nodes (Dijkstra; the graph is tiny). Returns [{ x, z, id }, ...] including both ends.
const routeCache = new Map<string, PathNode[]>();
export function route(from: string, to: string): PathNode[] {
  const key = from + ">" + to;
  const hit = routeCache.get(key);
  if (hit) return hit;
  const dist = new Map<string, number>([[from, 0]]),
    prev = new Map<string, string>(),
    open = new Set([from]);
  while (open.size) {
    let u: string | null = null,
      du = Infinity;
    for (const n of open) {
      const dn = dist.get(n) ?? Infinity;
      if (u === null || dn < du) {
        u = n;
        du = dn;
      }
    }
    if (u === null) break;
    open.delete(u);
    if (u === to) break;
    for (const [v, w] of ADJ[u] ?? []) {
      const d = du + w,
        dv = dist.get(v);
      if (dv === undefined || d < dv) {
        dist.set(v, d);
        prev.set(v, u);
        open.add(v);
      }
    }
  }
  const out: PathNode[] = [];
  if (dist.has(to))
    for (let n: string | undefined = to; n !== undefined; n = prev.get(n))
      out.unshift({ id: n, x: nodeAt(n).x, z: nodeAt(n).z });
  routeCache.set(key, out);
  return out;
}
export const routeLength = (pts: readonly Pt[]) =>
  pts.reduce((a, p, i) => {
    const q = pts[i - 1];
    return q ? a + Math.hypot(p.x - q.x, p.z - q.z) : 0;
  }, 0);
export function nearestNode(
  x: number,
  z: number,
  filter?: (n: PathNode) => boolean,
) {
  let best: PathNode | null = null,
    bd = Infinity;
  for (const n of Object.values(N)) {
    if (filter && !filter(n)) continue;
    const d = (n.x - x) ** 2 + (n.z - z) ** 2;
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return best;
}

// Queue spots at the stand's counter, front of the line first, then back along the stand's front off the footpath.
export const QUEUE = (
  [
    [-5, -6.3],
    [-5.75, -6.05],
    [-6.45, -6.05],
    [-7.15, -6.05],
    [-7.85, -6.05],
    [-8.55, -6.05],
    [-9.25, -6.05],
    [-9.95, -6.05],
  ] satisfies [number, number][]
).map(([x, z]) => ({ x, z }));
