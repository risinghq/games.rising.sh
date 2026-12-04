import { RNG, TAU, V3, lerp } from "../util.js";
import type { Branch, Leaf, Tree } from "../types.js";
import { perpBasis, sampleSpine } from "./spine.js";

const _t1 = new V3();

export function addLeaves(T: Tree, br: Branch): void {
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

/** A leaf card with the fields only `finalizeTree` can measure left blank. */
function newLeaf(card: Omit<Leaf, "lt" | "ao" | "fluff">): Leaf {
  return { ...card, lt: 0, ao: 1, fluff: new V3(0, 1, 0) };
}

export function computeFluff(T: Tree, l: Leaf): void {
  const fl = l.p.clone().sub(T.crownC);
  fl.y *= (0.8 * T.crownR) / T.crownRv;
  if (fl.lengthSq() < 1e-6) fl.set(0, 1, 0);
  fl.normalize();
  fl.y += 0.35;
  fl.normalize();
  l.fluff = fl;
}
