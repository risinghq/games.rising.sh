import * as THREE from "three";
import { SHAPES, SPECIES } from "./data.js";
import type {
  Branch,
  FruitSpec,
  Leaf,
  Season,
  Species,
  Tree,
  TreeOptions,
} from "./types.js";
import { DEG, RNG, TAU, UP, V3, clamp, lerp, smooth } from "./util.js";

/* ============================================================
   Tree skeleton generation. A tree is a list of branches
   (spine points + radii), leaf cards, fruit. Everything that
   both twins share is computed here, before any mutation.
   ============================================================ */
const _t1 = new V3(),
  _t3 = new V3();

function seasonHasLeaves(spec: Species, season: Season): boolean {
  if (season === "winter") return !!spec.evergreen;
  return true;
}

export function generateTree(
  specKey: string,
  season: Season,
  seed: number,
  opts: TreeOptions = {},
): Tree {
  const spec = SPECIES[specKey]!;
  const rng = new RNG(seed);
  const tr = spec.trunk;
  const trunkLen = rng.rr(tr.len) * (opts.heightScale || 1);
  const trunkRad = rng.rr(tr.radius) * (opts.girthScale || 1);
  const lean = rng.rr(tr.lean) + (opts.leanExtra || 0);
  const leanAz = opts.leanAz != null ? opts.leanAz : rng.range(0, TAU);
  const expLen = [trunkLen];
  for (let i = 0; i < spec.levels.length; i++)
    expLen.push(expLen[i]! * spec.levels[i]!.len * 0.8);
  const T: Tree = {
    specKey,
    spec,
    season,
    seed,
    branches: [],
    leaves: [],
    fruits: [],
    maxLevel: spec.levels.length,
    opts,
    trunkLen,
    trunkRad,
    leanAz,
    windBias: new V3(Math.sin(leanAz), 0, Math.cos(leanAz)),
    expLen,
    leafy: seasonHasLeaves(spec, season),
    canopyY: spec.canopyY ? rng.rr(spec.canopyY) * (opts.heightScale || 1) : 0,
    bloom:
      spec.blossom && spec.blossom.seasons.includes(season)
        ? spec.blossom
        : null,
    // Measured by finalizeTree once every branch exists.
    bounds: { min: new V3(), max: new V3() },
    H: 0,
    cx: 0,
    cz: 0,
    halfW: 0,
    crownC: new V3(),
    crownR: 0,
    crownRv: 0,
  };

  const dir = new V3(
    Math.sin(lean) * Math.sin(leanAz),
    Math.cos(lean),
    Math.sin(lean) * Math.cos(leanAz),
  ).normalize();
  growBranch(T, {
    level: 0,
    origin: new V3(0, -0.3, 0),
    dir,
    length: T.trunkLen,
    radius: T.trunkRad,
    parent: -1,
    attachT: 0,
    seed: rng.seed(),
    forkDepth: 0,
    t0: 0,
  });
  if (spec.fruit && spec.fruit.seasons.includes(season))
    placeFruit(T, spec.fruit, rng.seed());
  finalizeTree(T, rng.seed());
  return T;
}

export function sampleSpine(
  pts: readonly THREE.Vector3[],
  t: number,
  outP: THREE.Vector3,
  outT?: THREE.Vector3,
): THREE.Vector3 {
  const n = pts.length - 1,
    f = clamp(t, 0, 1) * n,
    i = Math.min(n - 1, Math.floor(f)),
    u = f - i;
  outP.copy(pts[i]).lerp(pts[i + 1], u);
  if (outT)
    outT
      .copy(pts[i + 1])
      .sub(pts[i])
      .normalize();
  return outP;
}
export function sampleRad(rads: readonly number[], t: number): number {
  const n = rads.length - 1,
    f = clamp(t, 0, 1) * n,
    i = Math.min(n - 1, Math.floor(f)),
    u = f - i;
  return lerp(rads[i], rads[i + 1], u);
}

export function perpBasis(
  tang: THREE.Vector3,
  outN: THREE.Vector3,
  outB: THREE.Vector3,
): void {
  const ref = Math.abs(tang.y) < 0.92 ? UP : _t3.set(1, 0, 0);
  outN.crossVectors(tang, ref).normalize();
  outB.crossVectors(tang, outN).normalize();
}

/** Where and how one branch starts. */
interface BranchPlan {
  level: number;
  origin: THREE.Vector3;
  dir: THREE.Vector3;
  length: number;
  radius: number;
  parent: number;
  attachT: number;
  seed: number;
  forkDepth: number;
  t0: number;
}

function growBranch(T: Tree, b: BranchPlan): Branch {
  const spec = T.spec,
    L = b.level,
    P = L === 0 ? spec.trunk : spec.levels[L - 1];
  const r = new RNG(b.seed);
  const fork = L === 0 && b.forkDepth === 0 ? spec.fork : null;
  const forks =
    !!fork && (T.opts.forceFork || (!T.opts.noFork && r.chance(fork.chance)));
  const n = P.sections || 6;
  const pts = [],
    rads = [];
  const p = b.origin.clone(),
    d = b.dir.clone().normalize(),
    w = new V3();
  const seg = b.length / n;
  const tip =
    (L === 0 ? (forks ? P.forkTip : b.forkDepth ? 0.12 : P.tip) : P.tip) ?? 0.3;
  for (let i = 0; i <= n; i++) {
    pts.push(p.clone());
    const t = i / n;
    let rr = b.radius * (1 - (1 - tip) * Math.pow(t, P.taperExp || 1));
    if (L === 0 && b.forkDepth === 0) {
      if (P.flare) rr *= 1 + P.flare * Math.exp(-t * 13);
      if (P.bottle)
        rr *=
          1 +
          P.bottle * Math.sin(Math.PI * clamp(t * 1.15, 0, 1)) -
          P.bottle * 0.6 * smooth(0.55, 1, t);
    }
    rads.push(Math.max(rr, 0.012));
    if (i === n) break;
    const g = P.gnarl || 0;
    w.x += r.range(-g, g);
    w.y += r.range(-g, g) * 0.4;
    w.z += r.range(-g, g);
    w.multiplyScalar(0.58);
    d.add(w);
    if (P.tropism) d.y += P.tropism;
    if (P.seek && T.canopyY) d.y += P.seek * clamp(T.canopyY - p.y, -1.6, 1.6);
    if (P.flat) d.y *= 1 - P.flat * 0.35;
    if (P.windBias) d.addScaledVector(T.windBias, P.windBias * 0.1);
    d.normalize();
    p.addScaledVector(d, seg);
  }
  const speed = 6.5;
  const br = {
    id: T.branches.length,
    level: L,
    parent: b.parent,
    attachT: b.attachT,
    pts,
    rads,
    length: b.length,
    children: [],
    seed: b.seed,
    forkDepth: b.forkDepth,
    t0: b.t0,
    t1: b.t0 + (b.length / speed) * (L === 0 ? 1.15 : 1),
    leafy: false,
  };
  T.branches.push(br);
  if (b.parent >= 0) T.branches[b.parent].children.push(br.id);

  // children
  if (L < spec.levels.length) {
    const C = spec.levels[L];
    const end = C.end != null ? C.end : 1;
    const placements = [];
    if (C.whorl) {
      const nW = r.ri(C.whorl.n);
      for (let wI = 0; wI < nW; wI++) {
        const tt = clamp(
          lerp(C.start, end, (wI + r.range(-0.18, 0.18)) / Math.max(1, nW - 1)),
          C.start,
          end,
        );
        const m = r.ri(C.whorl.per),
          az0 = r.range(0, TAU);
        for (let j = 0; j < m; j++)
          placements.push({
            t: tt,
            az: az0 + (j * TAU) / m + r.range(-0.22, 0.22),
          });
      }
    } else {
      let count = r.ri(C.count ?? 0);
      if (L === 0 && b.forkDepth === 1)
        count = Math.max(
          2,
          Math.round(count * clamp(b.length / T.trunkLen, 0.35, 1)),
        );
      else if (L > 0)
        count = Math.max(
          1,
          Math.round(count * clamp(b.length / T.expLen[L], 0.35, 1.25)),
        );
      if (L === 0 && b.forkDepth === 0 && T.opts.boughCount)
        count = T.opts.boughCount;
      let az = r.range(0, TAU);
      for (let k = 0; k < count; k++) {
        az += 2.39996 + r.range(-0.4, 0.4);
        placements.push({
          t: lerp(C.start, end, (k + r.range(0.2, 0.8)) / count),
          az,
        });
      }
    }
    const P0 = new V3(),
      Tg = new V3(),
      N = new V3(),
      B = new V3(),
      perp = new V3();
    for (const pl of placements) {
      sampleSpine(pts, pl.t, P0, Tg);
      const prad = sampleRad(rads, pl.t);
      perpBasis(Tg, N, B);
      perp
        .copy(N)
        .multiplyScalar(Math.cos(pl.az))
        .addScaledVector(B, Math.sin(pl.az));
      if (C.upBias) perp.y = lerp(perp.y, Math.abs(perp.y), C.upBias);
      if (C.flat) perp.y *= 1 - C.flat;
      if (perp.lengthSq() < 1e-4) perp.copy(N);
      perp.normalize();
      const ang = r.rr(C.angle) * DEG;
      const dirc = Tg.clone()
        .multiplyScalar(Math.cos(ang))
        .addScaledVector(perp, Math.sin(ang));
      if (C.flat) dirc.y *= 1 - C.flat * 0.7;
      dirc.normalize();
      const u = clamp((pl.t - C.start) / Math.max(0.01, end - C.start), 0, 1);
      let k;
      if (L === 0)
        k =
          b.forkDepth === 1
            ? SHAPES.vase(u)
            : (SHAPES[C.shape || "round"] || SHAPES.round)(u);
      else k = 1 - 0.45 * pl.t;
      let clen =
        (L === 0 ? T.trunkLen : b.length) * C.len * k * r.range(0.82, 1.16);
      if (L === 0 && T.opts.spreadScale) clen *= T.opts.spreadScale;
      if (C.shape === "irregular") clen *= r.range(0.75, 1.2);
      const crad = Math.min(prad * C.radius * r.range(0.9, 1.08), prad * 0.86);
      const cseed = r.seed();
      growBranch(T, {
        level: L + 1,
        origin: P0.clone(),
        dir: dirc,
        length: clen,
        radius: crad,
        parent: br.id,
        attachT: pl.t,
        seed: cseed,
        forkDepth: 0,
        t0: br.t0 + (br.t1 - br.t0) * pl.t + 0.02,
      });
    }
  }
  if (fork && forks) {
    const F = fork,
      k = r.ri(F.count),
      tipP = pts[n].clone();
    const Tg = pts[n]
        .clone()
        .sub(pts[n - 1])
        .normalize(),
      N = new V3(),
      B = new V3();
    perpBasis(Tg, N, B);
    const az0 = r.range(0, TAU);
    for (let i = 0; i < k; i++) {
      const az = az0 + (i * TAU) / k + r.range(-0.3, 0.3);
      const perp = N.clone()
        .multiplyScalar(Math.cos(az))
        .addScaledVector(B, Math.sin(az));
      const ang = r.rr(F.angle) * DEG;
      const dirc = Tg.clone()
        .multiplyScalar(Math.cos(ang))
        .addScaledVector(perp, Math.sin(ang))
        .normalize();
      growBranch(T, {
        level: 0,
        origin: tipP.clone(),
        dir: dirc,
        length: b.length * F.len * r.range(0.85, 1.12),
        radius: rads[n] * F.radius,
        parent: br.id,
        attachT: 1,
        seed: r.seed(),
        forkDepth: 1,
        t0: br.t1,
      });
    }
  }
  // leaves
  if (T.leafy) addLeaves(T, br);
  return br;
}

function addLeaves(T: Tree, br: Branch): void {
  const LV = T.spec.leaves,
    L = br.level;
  if (L < LV.minLevel && !(L === 0 && LV.trunkTip)) return;
  const lr = new RNG((br.seed ^ 0x5bd1e995) >>> 0);
  const dens = T.opts.leafDensity || 1;
  const P0 = new V3(),
    Tg = new V3(),
    N = new V3(),
    B = new V3();
  const bloom = T.bloom;
  const tex = () => (bloom && lr.chance(bloom.share) ? 1 : 0);
  if (LV.mode === "pad") {
    const isTip = br.children.length === 0;
    if (!isTip && L < T.maxLevel) return;
    const tipP = br.pts[br.pts.length - 1];
    if (LV.padMinFrac && T.canopyY && tipP.y < T.canopyY * LV.padMinFrac)
      return;
    const cnt = Math.max(1, Math.round(lr.ri(LV.padCount) * dens));
    const R = LV.padSize * lr.range(0.85, 1.15);
    for (let k = 0; k < cnt; k++) {
      const v = lr.unit(new V3());
      v.x *= R;
      v.z *= R;
      v.y = v.y * R * LV.flatten + R * (LV.padUp || 0.2);
      const p = tipP.clone().add(v);
      let up,
        spin = lr.range(0, TAU),
        flat = false;
      if (LV.layer) {
        const a = lr.range(0, TAU);
        up = new V3(
          Math.cos(a),
          lr.range(-0.15, 0.35),
          Math.sin(a),
        ).normalize();
        spin = lr.sign() * lr.range(0.55, 1.05);
        flat = true;
      } else
        up = new V3(lr.range(-0.6, 0.6), 1, lr.range(-0.6, 0.6)).normalize();
      T.leaves.push(
        newLeaf({
          p,
          up,
          spin,
          s: lr.rr(LV.size),
          branch: br.id,
          t: 1,
          ci: lr.int(0, 9),
          cj: lr.range(-1, 1),
          tex: tex(),
          flat,
        }),
      );
    }
    br.leafy = true;
    return;
  }
  if (L === 0 && !LV.trunkTip) return;
  const tStart =
    L === 0 ? (LV.trunkTip ?? 0) : L >= T.maxLevel ? LV.start : LV.tipStart;
  const cnt = Math.max(
    LV.minCount || 0,
    Math.round(
      LV.density * br.length * (1 - tStart) * dens + lr.range(-0.4, 0.4),
    ),
  );
  if (cnt <= 0) return;
  br.leafy = true;
  for (let k = 0; k < cnt; k++) {
    const t = lerp(tStart, 1, (k + lr.range(0.1, 0.95)) / cnt);
    sampleSpine(br.pts, t, P0, Tg);
    perpBasis(Tg, N, B);
    const a = lr.range(0, TAU);
    const side = N.clone()
      .multiplyScalar(Math.cos(a))
      .addScaledVector(B, Math.sin(a));
    const p = P0.clone().addScaledVector(side, lr.range(0, LV.spread));
    let up,
      spin = lr.range(0, TAU),
      flat = false;
    if (LV.mode === "hang")
      up = new V3(lr.range(-0.18, 0.18), -1, lr.range(-0.18, 0.18)).normalize();
    else if (LV.mode === "flat" || LV.mode === "spray") {
      const hz = new V3(-Tg.z, 0, Tg.x);
      if (hz.lengthSq() < 1e-4) hz.set(1, 0, 0);
      hz.normalize().multiplyScalar(lr.sign() * lr.range(0.3, 1.0));
      up = Tg.clone().add(hz);
      up.y = up.y * 0.35 + lr.range(-0.22, 0.06);
      up.normalize();
      flat = true;
      spin = LV.mode === "spray" ? lr.range(-1.25, 1.25) : lr.range(-0.3, 0.3);
    } else {
      up = Tg.clone().multiplyScalar(0.55).addScaledVector(side, 0.85);
      up.y += LV.upBias || 0;
      up.addScaledVector(lr.unit(_t1), 0.25).normalize();
    }
    T.leaves.push(
      newLeaf({
        p,
        up,
        spin,
        s: lr.rr(LV.size),
        branch: br.id,
        t,
        ci: lr.int(0, 9),
        cj: lr.range(-1, 1),
        tex: tex(),
        flat,
      }),
    );
  }
}

function placeFruit(T: Tree, F: FruitSpec, seed: number): void {
  const r = new RNG(seed);
  const tips = T.branches.filter((b) => b.level === T.maxLevel && b.leafy);
  r.shuffle(tips);
  const want = r.ri(F.count),
    palette = r.pick(F.colors);
  T.fruitPalette = palette;
  const P0 = new V3();
  for (let i = 0; i < tips.length && T.fruits.length < want; i++) {
    const b = tips[i];
    sampleSpine(b.pts, r.range(0.55, 0.95), P0);
    const size = F.size * r.range(0.85, 1.15);
    const p = P0.clone();
    p.y -= size * 1.25;
    if (T.fruits.some((f) => f.p.distanceTo(p) < size * 3)) continue;
    T.fruits.push({
      p,
      s: size,
      ci: r.int(0, palette.length - 1),
      branch: b.id,
      t: 0,
    });
  }
}

function finalizeTree(T: Tree, seed: number): void {
  const r = new RNG(seed);
  // bounds
  const min = new V3(1e9, 1e9, 1e9),
    max = new V3(-1e9, -1e9, -1e9);
  let hw = 0;
  for (const b of T.branches)
    for (const p of b.pts) {
      min.min(p);
      max.max(p);
      hw = Math.max(hw, Math.hypot(p.x, p.z));
    }
  for (const l of T.leaves) {
    const e = l.s * 0.8;
    min.x = Math.min(min.x, l.p.x - e);
    min.y = Math.min(min.y, l.p.y - e);
    min.z = Math.min(min.z, l.p.z - e);
    max.x = Math.max(max.x, l.p.x + e);
    max.y = Math.max(max.y, l.p.y + e);
    max.z = Math.max(max.z, l.p.z + e);
    hw = Math.max(hw, Math.hypot(l.p.x, l.p.z) + e);
  }
  T.bounds = { min, max };
  T.H = max.y + 0.1;
  T.cx = (min.x + max.x) / 2;
  T.cz = (min.z + max.z) / 2;
  hw = 0;
  for (const b of T.branches)
    for (const p of b.pts)
      hw = Math.max(hw, Math.hypot(p.x - T.cx, p.z - T.cz));
  for (const l of T.leaves)
    hw = Math.max(hw, Math.hypot(l.p.x - T.cx, l.p.z - T.cz) + l.s * 0.8);
  // crown centre / radius
  const cc = new V3();
  let n = 0;
  const src = T.leaves.length
    ? T.leaves.map((l) => l.p)
    : T.branches
        .filter((b) => b.level >= 1)
        .map((b) => b.pts[b.pts.length - 1]);
  for (const p of src) {
    cc.add(p);
    n++;
  }
  if (n) cc.multiplyScalar(1 / n);
  else cc.set(0, T.H * 0.6, 0);
  T.crownC = cc;
  let rh = 0,
    rv = 0;
  const dists = src
    .map((p) => Math.hypot(p.x - cc.x, p.z - cc.z))
    .sort((a, b) => a - b);
  rh = dists.length ? dists[Math.floor(dists.length * 0.92)] : 2;
  const dv = src.map((p) => Math.abs(p.y - cc.y)).sort((a, b) => a - b);
  rv = dv.length ? dv[Math.floor(dv.length * 0.92)] : 2;
  T.crownR = Math.max(1.5, rh);
  T.crownRv = Math.max(1.0, rv);
  T.halfW = hw + 0.15;
  // growth timeline normalisation
  let maxT = 0;
  for (const b of T.branches) maxT = Math.max(maxT, b.t1);
  const sc = 0.74 / maxT;
  for (const b of T.branches) {
    b.t0 *= sc;
    b.t1 *= sc;
  }
  let ly0 = 1e9,
    ly1 = -1e9;
  for (const l of T.leaves) {
    ly0 = Math.min(ly0, l.p.y);
    ly1 = Math.max(ly1, l.p.y);
  }
  for (const l of T.leaves) {
    const b = T.branches[l.branch];
    l.lt = clamp(lerp(b.t0, b.t1, l.t) + 0.05 + r.range(0, 0.14), 0, 0.95);
    const rel = _t1.copy(l.p).sub(cc);
    rel.y *= T.crownR / T.crownRv;
    const dist = rel.length() / T.crownR;
    computeFluff(T, l);
    const hf = ly1 > ly0 ? (l.p.y - ly0) / (ly1 - ly0) : 0.5;
    l.ao = clamp(0.62 + 0.32 * smooth(0.1, 1.05, dist) + 0.12 * hf, 0.6, 1.06);
  }
  for (const f of T.fruits) {
    const b = T.branches[f.branch];
    f.t = clamp(b.t1 + 0.12, 0, 0.97);
  }
}

/** A leaf card with the fields only `finalizeTree` can measure left blank. */
function newLeaf(card: Omit<Leaf, "lt" | "ao" | "fluff">): Leaf {
  return { ...card, lt: 0, ao: 1, fluff: new V3(0, 1, 0) };
}

function computeFluff(T: Tree, l: Leaf): void {
  const fl = l.p.clone().sub(T.crownC);
  fl.y *= (0.8 * T.crownR) / T.crownRv;
  if (fl.lengthSq() < 1e-6) fl.set(0, 1, 0);
  fl.normalize();
  fl.y += 0.35;
  fl.normalize();
  l.fluff = fl;
}

/* ---------- cloning & mutation primitives ---------- */
export function cloneTree(T: Tree): Tree {
  const C = Object.assign({}, T);
  C.branches = T.branches.map((b) =>
    Object.assign({}, b, {
      pts: b.pts.map((v) => v.clone()),
      rads: b.rads.slice(),
      children: b.children.slice(),
      ringT: b.ringT ? b.ringT.slice() : undefined,
    }),
  );
  C.leaves = T.leaves.map((l) =>
    Object.assign({}, l, {
      p: l.p.clone(),
      up: l.up.clone(),
      fluff: l.fluff.clone(),
    }),
  );
  C.fruits = T.fruits.map((f) => Object.assign({}, f, { p: f.p.clone() }));
  return C;
}
export function subtreeIds(T: Tree, id: number): Set<number> {
  const out = new Set([id]),
    stack = [id];
  while (stack.length) {
    const b = T.branches[stack.pop()!];
    for (const c of b.children)
      if (!out.has(c)) {
        out.add(c);
        stack.push(c);
      }
  }
  return out;
}
export function subtreeCentroid(
  T: Tree,
  ids: ReadonlySet<number>,
): THREE.Vector3 {
  const c = new V3();
  let n = 0;
  for (const l of T.leaves)
    if (ids.has(l.branch) && !l.gone) {
      c.add(l.p);
      n++;
    }
  if (!n)
    for (const id of ids) {
      const b = T.branches[id];
      for (const p of b.pts) {
        c.add(p);
        n++;
      }
    }
  return n ? c.multiplyScalar(1 / n) : c;
}
export function subtreeExtent(
  T: Tree,
  ids: ReadonlySet<number>,
  center: THREE.Vector3,
): number {
  const d = [];
  for (const l of T.leaves)
    if (ids.has(l.branch) && !l.gone) d.push(l.p.distanceTo(center));
  for (const id of ids) {
    const b = T.branches[id];
    for (const p of b.pts) d.push(p.distanceTo(center));
  }
  d.sort((a, b) => a - b);
  return d.length ? d[Math.floor(d.length * 0.85)] : 0.5;
}
export function removeSubtree(T: Tree, id: number): Set<number> {
  const ids = subtreeIds(T, id);
  for (const i of ids) T.branches[i].gone = true;
  for (const l of T.leaves) if (ids.has(l.branch)) l.gone = true;
  for (const f of T.fruits) if (ids.has(f.branch)) f.gone = true;
  return ids;
}
export function stripLeaves(T: Tree, ids: ReadonlySet<number>): void {
  for (const l of T.leaves) if (ids.has(l.branch)) l.gone = true;
  for (const f of T.fruits) if (ids.has(f.branch)) f.gone = true;
}
export function rotateSubtree(
  T: Tree,
  id: number,
  axis: THREE.Vector3,
  angle: number,
): Set<number> {
  const ids = subtreeIds(T, id),
    pivot = T.branches[id].pts[0].clone();
  const q = new THREE.Quaternion().setFromAxisAngle(
    axis.clone().normalize(),
    angle,
  );
  const rot = (v: THREE.Vector3) => v.sub(pivot).applyQuaternion(q).add(pivot);
  for (const i of ids) for (const p of T.branches[i].pts) rot(p);
  for (const l of T.leaves)
    if (ids.has(l.branch)) {
      rot(l.p);
      l.up.applyQuaternion(q);
      computeFluff(T, l);
    }
  for (const f of T.fruits) if (ids.has(f.branch)) rot(f.p);
  return ids;
}
export function truncateBranch(
  T: Tree,
  id: number,
  frac: number,
): { cut: THREE.Vector3; removed: Set<number> } {
  const b = T.branches[id];
  const n = b.pts.length - 1,
    f = frac * n,
    i = Math.floor(f),
    u = f - i;
  const cut = b.pts[i].clone().lerp(b.pts[Math.min(n, i + 1)], u),
    cr = lerp(b.rads[i], b.rads[Math.min(n, i + 1)], u);
  const removed = new Set<number>();
  for (const c of b.children) {
    const cb = T.branches[c];
    if (cb.attachT > frac - 0.02)
      for (const x of removeSubtree(T, c)) removed.add(x);
  }
  for (const l of T.leaves)
    if (l.branch === id && l.t > frac - 0.03) l.gone = true;
  for (const fr of T.fruits) if (fr.branch === id) fr.gone = true;
  const keep = Math.max(1, i);
  const times = b.pts.map((_, k) => lerp(b.t0, b.t1, k / n));
  b.pts = b.pts.slice(0, keep + 1);
  b.rads = b.rads.slice(0, keep + 1);
  b.ringT = times.slice(0, keep + 1);
  b.pts.push(cut);
  b.rads.push(cr * 0.92);
  b.ringT.push(lerp(b.t0, b.t1, frac));
  b.snapped = true;
  return { cut, removed };
}
export function clearLeavesAround(
  Ts: readonly Tree[],
  center: THREE.Vector3,
  radius: number,
): void {
  for (const T of Ts)
    for (const l of T.leaves)
      if (l.p.distanceTo(center) < radius) l.gone = true;
}
