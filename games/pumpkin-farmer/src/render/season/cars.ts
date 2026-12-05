// Cars: where the sim drives them (sim/traffic.js), gliding along their route between ticks so a bend is a smooth
// swing, not a chord. They point where the road goes: nobody reverses, and two cars are never in one place.
// Out of Marlene along the one-way lane, pulling up at the patch's open front to let a family out or pick one up,
// round the bend and up the beach road into the fog (shuttle vans in yellow), sitting on the slope; beach-lot cars
// nosing into their spaces on the sand and backing out; a few parked at the lot on the fog's edge, the line on Route 46
// fading into the fog, U-turns.
// A car coming onto the tile drives out of the line waiting at the road's mouth (or, for a pick-up from the car park,
// out of the fog behind it), so it is drawn a little behind where the sim has it (lag) and catches up; on the lane's
// straight no car is ever drawn closer than a car length and a gap to the one ahead, even for a frame.
import { ROAD } from "../../sim/layout.js";
import { pose as carPose } from "../../sim/traffic.js";
import { T } from "../../sim/tuning.js";
import type { Car, Family } from "../../sim/state.js";
import type { State } from "../../sim/types.js";
import type { Pools } from "./pools.js";

type Season = State["season"];

const CAR_COLS: [number, ...number[]] = [
  0xb5543f, 0x6f8b7b, 0x34445a, 0xe9d18a, 0xa9a8ad, 0xd98aa0, 0x8fb9b1,
  0xefe7cf,
];
const SHUTTLE = 0xe5b84a;
const LOT_Z = -6.9; // the lot's roofs, south of the footpath at Marlene's edge
// the road's mouth on the tile's west edge, the line waiting there and the U-turns out of it
const SPACE = T.season.car.length + T.season.car.gap,
  MOUTH = ROAD.west,
  LANE_Z: [number, number] = [ROAD.z, ROAD.zStand];
const LINE_END = -28.5,
  LINE_IN = -27; // past here a car in the line is all fog; a newcomer drives up from here
const CREEP = 6,
  LAG_RATE = 4,
  IN_LAG = SPACE + 0.5; // u/s at 1x: the line moving up; a newcomer catching up; out of the fog
const U_ARC = 0.9,
  U_R = 0.75,
  U_BACK = 5; // a U-turn: half a circle in 0.9 s, then back west at 5 u/s
// a car ahead of one swinging round must be this far ahead (its nose sweeps ~1.3 east as it swings south), and so the
// line's first car waits this far back from the mouth: a car coming onto the lane is never in a U-turn's sweep
const U_REACH = SPACE + 0.1,
  HEAD = U_REACH + 0.2;

interface LineCar {
  x: number;
  col: number;
}
interface Uturn {
  t: number;
  x: number;
  col: number;
}
interface CarG {
  key: number;
  r: string;
  s0: number;
  s1: number;
  lag: number;
  seen: boolean;
  ds: number;
  p: ReturnType<typeof carPose>;
  c: Car;
}

const carCol = (f: Family | undefined, id: number) =>
  f?.park === "shuttle" ? SHUTTLE : (CAR_COLS[id % CAR_COLS.length] ?? 0);
const uturnX = (u: { t: number; x: number }) =>
  u.t < U_ARC
    ? u.x + U_R * Math.sin((Math.max(0, u.t) / U_ARC) * Math.PI)
    : u.x - (u.t - U_ARC) * U_BACK;

// What the sim's line on Route 46 says this frame: the keys front first (fog cars by their order, then the road's
// queue), the fog cars, whether the line starts afresh, the spots of cars that left it for a space, and where each fog
// car that drove from it onto the lane stood.
interface LineNow {
  keys: string[];
  fog0: Car[];
  first: boolean;
  parked: LineCar[];
  entered: Map<number, LineCar | undefined>;
}

// Moves a glide on to this frame: a new tick's start and end, the lag caught up, the pose along the route.
function advance(g: CarG, c: Car, key: number, k: number, gdt: number) {
  if (g.key !== key) {
    g.key = key;
    g.s0 = Math.abs(c.s - g.s1) > 3 ? c.s : g.s1;
    g.s1 = c.s;
  }
  g.seen = true;
  g.lag = Math.min(0, g.lag + LAG_RATE * gdt);
  g.ds = g.s0 + (g.s1 - g.s0) * k + g.lag;
  g.p = carPose(c, g.ds);
  g.c = c;
}

function shiftBack(g: CarG, d: number) {
  g.lag += d;
  g.ds += d;
  g.p = carPose(g.c, g.ds);
}

// On the patch side's lane: just ahead of a car swinging round (inside its nose's reach), a car is drawn no further back
// than that, if the sim has it there; a car about to U-turn, or swinging round, holds its bit of the lane, so whoever's
// behind waits. Returns the nearest x ahead that the car keeps a space behind.
function yieldToUturns(
  g: CarG,
  swinging: number[],
  held: number[],
  ahead: number,
) {
  for (const x of swinging)
    if (g.p.x > x - U_REACH && g.p.x < x && g.lag < 0)
      shiftBack(g, Math.min(-g.lag, x - g.p.x));
  for (const x of held) if (x > g.p.x - 1e-3) ahead = Math.min(ahead, x);
  return ahead;
}

export function createCars({ putCar }: Pools) {
  const carG = new Map<number, CarG>(); // cars' glide along their routes
  const uturns: Uturn[] = [],
    line = new Map<string, LineCar>(),
    colOf = new Map<number, number>(); // the Route 46 line by key; each car's paint
  let lineKeys: string[] = [],
    lineDay = -1,
    turnedNow = 0;

  function draw(s: State, key: number, acc: number, gdt: number) {
    const se = s.season,
      fams = new Map(se.families.map((f) => [f.id, f]));
    if (s.clock.day !== lineDay) newDay(s.clock.day);
    for (const id of colOf.keys())
      if (!se.cars.some((c) => c.id === id)) colOf.delete(id);
    const colFor = (c: Car | undefined) => paintOf(c, fams);
    const q = updateLine(se);
    const drawn = glideCars(se, key, acc, gdt, q);
    const { rear0, lane0 } = spaceLanes(drawn);
    for (const g of drawn) putCar(g.p.x, g.p.z, g.p.yaw, colFor(g.c)); // in the sim's order (tools/speeds.mjs reads them so)
    for (const [id, g] of carG) {
      if (!g.seen) carG.delete(id);
      g.seen = false;
    }
    drawLot(se);
    drawLine(q, rear0, gdt, colFor);
    drawUturns(gdt, lane0);
  }

  function newDay(day: number) {
    lineDay = day;
    line.clear();
    lineKeys = [];
    uturns.length = 0;
  }

  // A car keeps the paint it was first drawn in.
  function paintOf(c: Car | undefined, fams: Map<number, Family>) {
    if (!c) return CAR_COLS[0];
    let k = colOf.get(c.id);
    if (k == null)
      colOf.set(
        c.id,
        (k = carCol(c.fam != null ? fams.get(c.fam) : undefined, c.fam ?? 0)),
      );
    return k;
  }

  // the line on Route 46 at the patch side's mouth: cars with a space waiting their turn to come in (fog cars, in the
  // order they go), then the cars still waiting for a space (s.season.road.cars), front first
  function updateLine(se: Season): LineNow {
    const fog0 = se.cars
      .filter((c) => c.q >= 0 && c.r !== "stand")
      .sort((a, b) => a.q - b.q);
    const keys = [
      ...fog0.map((c) => `c${c.id}`),
      ...se.road.cars.map((rc) => `r${rc.e[1]}`),
    ];
    const cur = new Set(keys),
      was = new Set(lineKeys),
      first = !lineKeys.length && !line.size;
    // a car that found a space keeps its place in the line (it was the front of the road's queue): same car, same spot
    const gone = lineKeys.filter((k) => k[0] === "r" && !cur.has(k)),
      fresh = keys.filter((k) => k[0] === "c" && !was.has(k));
    // (the sim parks the front of the road's queue first, then turns away whoever ran out of patience: the U-turns this
    // frame are the last of the cars gone from it)
    const nU = Math.min(gone.length, turnedNow),
      parked = gone
        .slice(0, gone.length - nU)
        .flatMap((k) => line.get(k) ?? []);
    turnedNow = 0;
    for (const k of fresh) {
      const p = parked.shift();
      if (p) line.set(k, { ...p });
    }
    startUturns(gone.slice(gone.length - nU));
    const entered = leaveLine(cur);
    lineKeys = keys;
    return { keys, fog0, first, parked, entered };
  }

  // ...and one whose driver gave up swings out of the line and back over the ridge (never through the line or another
  // car on its way back: it waits its turn in the line until the way back past it is clear)
  function startUturns(quit: string[]) {
    for (const k of quit) {
      const it = line.get(k);
      if (it && it.x > LINE_END)
        uturns.push({ t: -1e-6, x: it.x, col: it.col });
    }
  }

  // Drops the cars no longer in the line; returns where each fog car that drove onto the lane stood.
  function leaveLine(cur: Set<string>) {
    const entered = new Map<number, LineCar | undefined>();
    for (const k of lineKeys)
      if (!cur.has(k)) {
        if (k[0] === "c" && line.has(k)) entered.set(+k.slice(1), line.get(k));
        line.delete(k);
      }
    return entered;
  }

  // the road's cars, newcomers lagging back to where they came from
  function glideCars(
    se: Season,
    key: number,
    acc: number,
    gdt: number,
    q: LineNow,
  ) {
    const drawn: CarG[] = [],
      k = acc < 0 ? 0 : acc > 1 ? 1 : acc;
    for (const c of se.cars) {
      if (c.q >= 0) continue; // still in Marlene, waiting to come in
      const g = glideOf(c, key, q);
      advance(g, c, key, k, gdt);
      drawn.push(g);
    }
    return drawn;
  }

  // A car's glide, started afresh on a new route: a car that went straight from the road's queue onto the lane (its
  // space came free with the mouth clear) starts back where it stood in the line, in its paint.
  function glideOf(c: Car, key: number, q: LineNow) {
    const had = carG.get(c.id);
    if (had && had.r === c.r) return had;
    const from =
        q.entered.get(c.id) ||
        (c.r !== "stand" && c.s < 1.5 && !had ? q.parked.shift() : null),
      lag = from
        ? Math.min(0, Math.max(from.x - MOUTH, -SPACE - 1))
        : had || c.s > 1.5
          ? 0
          : -IN_LAG;
    if (from) colOf.set(c.id, from.col);
    const g: CarG = {
      key,
      r: c.r,
      s0: c.s,
      s1: c.s,
      lag,
      seen: false,
      ds: 0,
      p: { x: 0, z: 0, yaw: 0 },
      c,
    };
    carG.set(c.id, g);
    return g;
  }

  // on each side's straight, front first: nobody is drawn into the car ahead (the lag takes up the difference)
  function spaceLanes(drawn: CarG[]) {
    const lanes: [CarG[], CarG[]] = [[], []];
    for (const g of drawn) {
      const sd: 0 | 1 = g.c.r === "stand" ? 1 : 0;
      if (Math.abs(g.p.yaw) < 1e-6 && Math.abs(g.p.z - LANE_Z[sd]) < 1e-3)
        lanes[sd].push(g);
    }
    let rear0 = MOUTH;
    const held = uturns.filter((u) => u.t < U_ARC).map((u) => u.x),
      lane0: number[] = [];
    const swinging = uturns
      .filter((u) => u.t >= 0 && u.t < U_ARC)
      .map((u) => u.x + U_REACH);
    lanes.forEach((L, sd) => {
      L.sort((a, b) => b.p.x - a.p.x);
      let ahead = Infinity;
      for (const g of L) {
        if (sd === 0) ahead = yieldToUturns(g, swinging, held, ahead);
        if (g.p.x > ahead - SPACE) shiftBack(g, ahead - SPACE - g.p.x);
        ahead = g.p.x;
        if (sd === 0) {
          rear0 = Math.min(rear0, g.p.x);
          lane0.push(g.p.x);
        }
      }
    });
    return { rear0, lane0 };
  }

  // the lot at Marlene's edge: a few roofs
  function drawLot(se: Season) {
    for (let i = 0; i < Math.min(3, se.parking.main); i++)
      putCar(
        -18.4 + i * 1.25,
        LOT_Z,
        Math.PI / 2,
        CAR_COLS[(i * 3 + 1) % CAR_COLS.length] ?? 0,
      );
  }

  // the line itself, creeping up a car at a time and fading into the fog at the mouth (fog.js): a car length and a gap
  // apart, behind the last car on the lane, and behind anyone still swinging out of it
  function drawLine(
    q: LineNow,
    rear0: number,
    gdt: number,
    colFor: (c: Car | undefined) => number,
  ) {
    let limit = rear0 - SPACE;
    q.keys.forEach((key2, i) => {
      const tgt = MOUTH - HEAD - SPACE * i,
        it = lineCar(key2, tgt, limit, q, colFor);
      it.x = Math.min(tgt, it.x + CREEP * gdt);
      for (const u of uturns)
        if (u.t < U_ARC && u.x > it.x - 1e-3)
          limit = Math.min(limit, u.x - SPACE);
      it.x = Math.min(it.x, limit);
      limit = it.x - SPACE;
      if (it.x > LINE_END) putCar(it.x, ROAD.z, 0, it.col);
    });
  }

  // A car in the line by its key; a newcomer joins at its spot, or drives up out of the fog.
  function lineCar(
    key2: string,
    tgt: number,
    limit: number,
    q: LineNow,
    colFor: (c: Car | undefined) => number,
  ) {
    const had = line.get(key2);
    if (had) return had;
    const col =
      key2[0] === "c"
        ? colFor(q.fog0.find((c) => `c${c.id}` === key2))
        : (CAR_COLS[(+key2.slice(1) * 5 + 2) % CAR_COLS.length] ?? 0);
    const it = {
      x: q.first ? Math.min(tgt, limit) : Math.min(tgt, limit, LINE_IN),
      col,
    };
    line.set(key2, it);
    return it;
  }

  // U-turns: out of the line to the south (away from the stand's lane), round, and back west into the fog
  function drawUturns(gdt: number, lane0: number[]) {
    for (let i = uturns.length - 1; i >= 0; i--) {
      const u = uturns[i];
      if (!u) continue;
      if (u.t < 0) {
        // waiting: anyone out ahead of it still to come by?
        // (and room to swing: its nose sweeps a car length east of where it stands)
        if (
          uturns.some((o) => o !== u && o.t >= 0 && uturnX(o) > u.x - SPACE) ||
          lane0.some((x) => x > u.x - SPACE && x < u.x + U_REACH)
        ) {
          putCar(u.x, ROAD.z, 0, u.col);
          continue;
        }
        u.t = 0;
      }
      u.t += gdt;
      if (u.t < U_ARC) {
        const a = (u.t / U_ARC) * Math.PI;
        putCar(
          u.x + U_R * Math.sin(a),
          ROAD.z + U_R * (1 - Math.cos(a)),
          -a,
          u.col,
        );
        continue;
      }
      const x = u.x - (u.t - U_ARC) * U_BACK;
      if (x < LINE_END) {
        uturns.splice(i, 1);
        continue;
      }
      putCar(x, ROAD.z + 2 * U_R, Math.PI, u.col);
    }
  }

  return {
    draw,
    /** The sim turned a driver away this tick; the next draw sends the last car gone from the line round. */
    noteUturn() {
      turnedNow++;
    },
  };
}
