// The path graph (layout's plus the season's shortcuts), walkers, and where folks and your farmer stand.
import type { PathNode } from "../layout.js";
import {
  PLACES,
  NODES,
  EDGES,
  QUEUE,
  ROAD,
  aisleZ,
  PICK_X,
  nodeAt,
} from "../layout.js";
import type { Walker } from "../state.js";
import { ROAD_B0, ROAD_B1, S, r3 } from "./ctx.js";

// ------------------------------------------------------------ the path graph (layout's, plus season shortcuts)
// Folks cut straight through the patch in line with its two gates (x = -0.8 from the main gate, x = -5 from the stand's
// little gate, stepping over the vines) instead of walking each aisle to its end, and across the grass to the giant
// corner (from the patch's west path, and from the lane by the patch). Fun beats fidelity: at a stroll it keeps a
// visit near ~100 game-minutes. Your farmer knows the farm's short cuts [motion round 2]: out behind the stand and
// straight across the yard to the barn door (2.2 s), the wagon straight from the barn door to the end of a front row,
// from the stand's corner over the lane and past the patch's corner to the giant (3 s), and over the lane at the main
// gate (the cars stop for you).
const G: Record<string, PathNode> = { ...NODES };
G.standSE = { id: "standSE", x: -3.0, z: -8.8 }; // round the back of the stand
G.fenceW = { id: "fenceW", x: -9.95, z: -3.25 }; // the patch fence's west end
const G_TEND = { id: "g_tend", x: -12.7, z: 5.4 };
G.g_tend = G_TEND; // where your farmer tends the giant
const EXTRA: [string, string][] = [
  ["aw5", "g_view"],
  ["l_patchW", "g_view"],
  ["gate", "x0"],
];
const FARMER_EXTRA: [string, string][] = [
  ["corral", "standSE"],
  ["standSE", "barn"],
  ["corral", "fenceW"],
  ["fenceW", "g_tend"],
  ["g_tend", "g_se"],
  ["g_tend", "g_view"],
  ["corral", "l_gate"],
  ["l_gate", "gate"],
  ...[0, 1, 2, 3, 4].map((r): [string, string] => ["barn", `aw${r}`]),
];
for (let r = 0; r < 7; r++) {
  G[`x${r}`] = { id: `x${r}`, x: nodeAt("gate").x, z: aisleZ(r) };
  EXTRA.push([`x${r}`, `p${r}_2`], [`x${r}`, `p${r}_3`]);
  if (r) EXTRA.push([`x${r - 1}`, `x${r}`], [`p${r - 1}_1`, `p${r}_1`]);
}
// Nodes by index; shortest paths come from one array Dijkstra per source node (computed on first use, then kept). Two
// graphs: the folks' and your farmer's (theirs plus the short cuts).
export type XZ = [number, number];
export interface Graph {
  adj: number[][];
  prev: (Int16Array | undefined)[];
  routes: (XZ[] | undefined)[][];
  live: boolean[];
  nearest: Map<number, number>;
}
const NODE_IDS = Object.keys(G),
  NN = NODE_IDS.length;
const NODE_I: Record<string, number> = Object.fromEntries(
  NODE_IDS.map((id, i) => [id, i]),
);
const nodeOf = (id: string) => {
  const n = G[id];
  if (!n) throw new Error(`season: no node ${id}`);
  return n;
};
const nodeIndex = (id: string) => {
  const i = NODE_I[id];
  if (i === undefined) throw new Error(`season: no node ${id}`);
  return i;
};
const NX = Float64Array.from(NODE_IDS, (id) => nodeOf(id).x),
  NZ = Float64Array.from(NODE_IDS, (id) => nodeOf(id).z);
const nx = (i: number) => NX[i] ?? 0,
  nz = (i: number) => NZ[i] ?? 0;
function graph(edges: readonly (readonly [string, string])[]): Graph {
  const adj: number[][] = NODE_IDS.map(() => []);
  for (const [a, b] of edges) {
    const ia = nodeIndex(a),
      ib = nodeIndex(b),
      d = Math.hypot(nx(ia) - nx(ib), nz(ia) - nz(ib));
    adj[ia]?.push(ib, d);
    adj[ib]?.push(ia, d);
  }
  return {
    adj,
    prev: new Array(NN),
    routes: NODE_IDS.map(() => new Array(NN)),
    live: adj.map((a) => a.length > 0),
    nearest: new Map(),
  };
}
const FOLK = graph([...EDGES, ...EXTRA]),
  FARM = graph([...EDGES, ...EXTRA, ...FARMER_EXTRA]);
function prevFrom(src: number, g: Graph) {
  const dist = new Float64Array(NN).fill(Infinity),
    prev = new Int16Array(NN).fill(-1),
    done = new Uint8Array(NN);
  const dd = (i: number) => dist[i] ?? Infinity;
  dist[src] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < NN; i++)
      if (!done[i] && dd(i) < Infinity && (u < 0 || dd(i) < dd(u))) u = i;
    if (u < 0) break;
    done[u] = 1;
    const adj = g.adj[u] ?? [];
    for (let k = 0; k < adj.length; k += 2) {
      const v = adj[k] ?? 0,
        nd = dd(u) + (adj[k + 1] ?? 0);
      if (nd < dd(v)) {
        dist[v] = nd;
        prev[v] = u;
      }
    }
  }
  return prev;
}
// The route from node ia to node ib (indexes) as [x, z] points (cached; callers copy the outer array, never the points).
function routePts(ia: number, ib: number, g = FOLK): XZ[] {
  const cache = g.routes[ia];
  if (!cache) return [];
  const hit = cache[ib];
  if (hit) return hit;
  const prev = (g.prev[ia] ||= prevFrom(ia, g));
  const out: XZ[] = [];
  if (ia === ib || (prev[ib] ?? -1) >= 0)
    for (let n = ib; n >= 0; n = n === ia ? -1 : (prev[n] ?? -1))
      out.unshift([nx(n), nz(n)]);
  return (cache[ib] = out);
}
// The node nearest a point (index) on a graph. Walkers stand on a few hundred distinct spots, so answers are remembered.
function nearestIdx(x: number, z: number, g = FOLK) {
  const key = Math.round(x * 1000) * 1e6 + Math.round(z * 1000);
  let best = g.nearest.get(key);
  if (best !== undefined) return best;
  let bd = Infinity;
  best = 0;
  for (let i = 0; i < NN; i++) {
    if (!g.live[i]) continue;
    const dx = nx(i) - x,
      dz = nz(i) - z,
      d = dx * dx + dz * dz;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  if (g.nearest.size > 20000) g.nearest.clear();
  g.nearest.set(key, best);
  return best;
}
// Point a walker (family or farmer) at (x, z) along the graph; node: arrive exactly on that node.
export function walkTo(w: Walker, x: number, z: number, node?: string) {
  const g = w.tasks ? FARM : FOLK; // your farmer (with tasks) knows the short cuts
  // routes are cached: copy the points too, or two walkers share them and a save can't carry the state (saves.test)
  const pts = routePts(
    nearestIdx(w.x, w.z, g),
    node ? nodeIndex(node) : nearestIdx(x, z, g),
    g,
  ).map((p): XZ => [p[0], p[1]]);
  // don't step back to a node we have already passed, nor walk past the spot to its node and back
  const p0 = pts[0],
    p1 = pts[1];
  if (
    p0 &&
    p1 &&
    (p0[0] - w.x) * (p1[0] - p0[0]) + (p0[1] - w.z) * (p1[1] - p0[1]) < 0
  )
    pts.shift();
  if (!node && pts.length >= 2) {
    const a = pts.at(-2),
      b = pts.at(-1);
    if (a && b && (b[0] - a[0]) * (x - b[0]) + (b[1] - a[1]) * (z - b[1]) < 0)
      pts.pop();
  }
  const last = pts.at(-1);
  if (!node && (!last || Math.abs(last[0] - x) + Math.abs(last[1] - z) > 0.01))
    pts.push([r3(x), r3(z)]);
  w.path = pts;
  w.pi = 0;
  w.target = { x: r3(x), z: r3(z) };
}
// Move along the path; true when there.
export function step(w: Walker, dist: number) {
  if (w.kerb) return false; // waiting at the kerb for a gap in the traffic
  if (w.kerb === false && w.z > ROAD_B0 && w.z < ROAD_B1) dist *= S.crossHurry; // folks hurry across the road
  const path = w.path;
  let hx = 0,
    hz = 0,
    turned = false;
  while (w.pi < path.length && dist > 1e-9) {
    const p = path[w.pi];
    if (!p) break;
    const px = p[0] ?? 0,
      pz = p[1] ?? 0,
      dx = px - w.x,
      dz = pz - w.z,
      d = Math.sqrt(dx * dx + dz * dz);
    if (d > 1e-6) {
      hx = dx;
      hz = dz;
      turned = true;
    }
    if (d <= dist) {
      w.x = px;
      w.z = pz;
      dist -= d;
      w.pi++;
    } else {
      w.x = r3(w.x + (dx / d) * dist);
      w.z = r3(w.z + (dz / d) * dist);
      dist = 0;
    }
  }
  if (turned) w.heading = r3(Math.atan2(hx, hz));
  return w.pi >= path.length;
}
export const near = (
  a: { x: number; z: number },
  x: number,
  z: number,
  r: number,
) => (a.x - x) ** 2 + (a.z - z) ** 2 <= r * r;

export const pickX = (k: number) => PICK_X[k] ?? 0;
// Where your farmer goes for each station (design §7 station bar: Stand · Patch · Barn · Giant · Lot).
export const FARMER_SPOTS = {
  stand: { x: -3.05, z: -7.45 },
  barn: { ...PLACES.barn.door },
  giant: { x: G_TEND.x, z: G_TEND.z },
  lot: { x: -17.2, z: ROAD.walk },
  patch: { x: pickX(2), z: aisleZ(0) },
};
export const rowSpot = (r: number) => ({ x: pickX(2), z: aisleZ(r) });
export const PICK_NEAR = [0, 1, 1, 2, 2, 2, 3, 3]; // pick-spot indexes, weighted between the two gates
const QUEUE_END = QUEUE.at(-1) ?? { x: 0, z: 0 };
export const queueSpot = (i: number) =>
  QUEUE[i] ?? { x: QUEUE_END.x - 0.7 * (i - QUEUE.length + 1), z: QUEUE_END.z };
