// ---- the overlay: rings, outlines, handles, the ghost of what you're placing ---------------------------------------------------
function edMat(color: THREE.ColorRepresentation, opacity: number, depthTest = true) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest, depthWrite: false, side: THREE.DoubleSide, fog: false });
}
// a flat ribbon lying on the ground along a line (dashed if asked)
function edRibbon(pts: EditorPoint[], closed: boolean, w: number, mat: THREE.Material, o: EditorOpts = {}) {
  const P = [], step = o.step ?? 0.8, lift = o.lift ?? 0.07, dash = o.dash || 0;
  const seq = closed ? [...pts, pts[0]] : pts;
  let run = 0;
  for (let i = 0; i < seq.length - 1; i++) {
    const [x0, z0] = seq[i], [x1, z1] = seq[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 1e-4) continue;
    const n = Math.max(1, Math.ceil(L / step)), nx = -(z1 - z0) / L * w / 2, nz = (x1 - x0) / L * w / 2;
    for (let k = 0; k < n; k++) {
      const ta = k / n, tb = (k + 1) / n;
      if (dash && Math.floor((run + ta * L) / dash) % 2 === 1) continue;
      const xa = lerp(x0, x1, ta), za = lerp(z0, z1, ta), xb = lerp(x0, x1, tb), zb = lerp(z0, z1, tb);
      const ya = Math.max(terrainH(xa, za), WATER_Y) + lift, yb = Math.max(terrainH(xb, zb), WATER_Y) + lift;
      P.push(xa + nx, ya, za + nz, xa - nx, ya, za - nz, xb + nx, yb, zb + nz, xb + nx, yb, zb + nz, xa - nx, ya, za - nz, xb - nx, yb, zb - nz);
    }
    run += L;
  }
  if (o.round) for (const [x, z] of seq) {   // round joints, so a bent line doesn't crack at its corners
    const y = Math.max(terrainH(x, z), WATER_Y) + lift, r = w / 2;
    for (let k = 0; k < 12; k++) { const a0 = k / 12 * TAU, a1 = (k + 1) / 12 * TAU; P.push(x, y, z, x + Math.cos(a0) * r, y, z + Math.sin(a0) * r, x + Math.cos(a1) * r, y, z + Math.sin(a1) * r); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const m = new THREE.Mesh(g, mat); m.renderOrder = o.order ?? 20; m.frustumCulled = false;
  return m;
}
const edCircle = (x: number, z: number, r: number, n = 48): EditorPoint[] => { const out: EditorPoint[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; out.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); } return out; };
interface EditorOutline { pts: EditorPoint[]; closed: boolean; w?: number; pad?: number }
function edOutline(h: EditorHandle): EditorOutline | null {   // the shape an object is drawn round with
  const o = h.o; if (!o) return null;
  const K = AK[h.obj.kind];
  if (K.multi) return { pts: o.pts!, closed: false, w: h.obj.kind === 'path' ? o.P.width! : K.r * 2 };
  if (h.building) return { pts: h.building.footprint as EditorPoint[], closed: true, pad: 0.35 };
  if (h.fp) return { pts: h.fp as EditorPoint[], closed: true, pad: 0.3 };
  const r = (K.pickR ? K.pickR(o.P) : K.r) + 0.25;
  return { pts: edCircle(o.x, o.z, Math.max(0.45, r), r > 6 ? 72 : 36), closed: true };
}
function padPoly(pts: EditorPoint[], d: number): EditorPoint[] {   // push a convex polygon out by d
  let cx = 0, cz = 0; for (const [x, z] of pts) { cx += x; cz += z; } cx /= pts.length; cz /= pts.length;
  return pts.map(([x, z]) => { const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1; return [x + dx / l * d * 1.41, z + dz / l * d * 1.41] as EditorPoint; });
}
function capsule(pts: EditorPoint[], r: number): EditorPoint[] {   // a closed outline round a line of points, with rounded ends — so a selected path stays visible
  const P = pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-3);
  if (P.length < 2) return P.length ? edCircle(P[0][0], P[0][1], r, 24) : [];
  const dir = (a: EditorPoint, b: EditorPoint): EditorPoint => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const side = (seq: EditorPoint[]) => {   // offset down the left of seq: mitred at gentle bends, bevelled at sharp ones
    const out: EditorPoint[] = [];
    for (let i = 0; i < seq.length; i++) {
      const b = seq[i], d1 = i > 0 ? dir(seq[i - 1], b) : null, d2 = i < seq.length - 1 ? dir(b, seq[i + 1]) : null;
      const n1 = d1 && [-d1[1], d1[0]], n2 = d2 && [-d2[1], d2[0]];
      if (!n1 || !n2) { const n = (n1 || n2)!; out.push([b[0] + n[0] * r, b[1] + n[1] * r]); continue; }
      let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const ml = Math.hypot(mx, mz), cos = ml / 2;
      if (cos < 0.55) { out.push([b[0] + n1[0] * r, b[1] + n1[1] * r], [b[0] + n2[0] * r, b[1] + n2[1] * r]); continue; }
      mx /= ml; mz /= ml; out.push([b[0] + mx * r / cos, b[1] + mz * r / cos]);
    }
    return out;
  };
  const cap = (e: EditorPoint, d: EditorPoint) => {   // half a circle round the end e, from the left of d round to its right
    const out: EditorPoint[] = [], a0 = Math.atan2(d[1], d[0]);
    for (let k = 1; k < 10; k++) { const a = a0 + Math.PI / 2 - k / 10 * Math.PI; out.push([e[0] + Math.cos(a) * r, e[1] + Math.sin(a) * r]); }
    return out;
  };
  const n = P.length, R = P.slice().reverse();
  return [...side(P), ...cap(P[n - 1], dir(P[n - 2], P[n - 1])), ...side(R), ...cap(P[0], dir(P[1], P[0]))];
}
function edClearOv() { const ov = EDIT.ov; if (!ov) return; for (let i = ov.children.length - 1; i >= 0; i--) { const c = ov.children[i]; if (c === EDIT.ghost?.group) continue; ov.remove(c); c.traverse((m) => { if (m instanceof THREE.Mesh && !m.userData.keepGeo) m.geometry.dispose(); }); } }
function edRebuildOv() {
  edClearOv();
  const runtime = editorRuntime(); if (!runtime) return;
  const { mats: M, ov } = runtime, a = EDIT.area;
  // every area's edge, yours brightest
  for (const ar of AREAS.list) {
    if (!ar.hdr) continue;
    const cur = ar === a;
    const ring = edRibbon(edCircle(ar.hdr.x, ar.hdr.z, ar.hdr.r, Math.max(48, Math.round(ar.hdr.r * 3))), true, cur ? 0.32 : 0.22, cur ? M.ring : M.ringDim, { dash: 1.6, step: 0.8, lift: 0.1, order: 18 });
    ring.userData.area = ar; ov.add(ring);
  }
  if (a && a.hdr) {   // the pin in the middle: drag it to move the whole area
    const y = terrainH(a.hdr.x, a.hdr.z);
    const pin = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), M.pin); pole.position.y = 1.3;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), M.pinGem); gem.position.y = 3.2; gem.scale.y = 1.4; EDIT.pinGem = gem;
    pin.add(pole, gem); pin.position.set(a.hdr.x, y, a.hdr.z); pin.renderOrder = 22; pole.renderOrder = gem.renderOrder = 22;
    pin.userData.area = a; pin.userData.base = pin.position.clone(); ov.add(pin);
    // markers for the things that have no body: lights, haunts, cleared and levelled ground
    for (const h of a.handles) {
      if (!h.o) continue;
      const k = h.obj.kind, o = h.o;
      const add = (m: THREE.Object3D) => { m.userData.area = a; ov.add(m); };
      if (ED_MARKED.has(k) && h.anchor) { const m = new THREE.Mesh(EDIT.markGeo, M.mark); m.userData.keepGeo = true; m.position.set(h.anchor.x, h.anchor.y + 0.5, h.anchor.z); m.userData.base = m.position.clone(); m.renderOrder = 21; add(m); }
      if (k === 'light') add(edRibbon(edCircle(o.x, o.z, 0.6, 20), true, 0.14, M.light, { order: 19 }));
      if (k === 'gloam') add(edRibbon(edCircle(o.x, o.z, o.P.radius!, 64), true, 0.3, M.gloam, { dash: 1.2, order: 19 }));
      if (k === 'clear') add(edRibbon(edCircle(o.x, o.z, o.P.radius!, 48), true, 0.18, M.clear, { dash: 0.8, order: 19 }));
      if (k === 'flatten' && h.fp) add(edRibbon(h.fp as EditorPoint[], true, 0.18, M.clear, { dash: 0.8, order: 19 }));
      if (k === 'pond') add(edRibbon(edCircle(o.x, o.z, o.P.radius!, 48), true, 0.16, M.water, { dash: 0.8, order: 19 }));
    }
  }
  // the hovered thing, and the selected one (always on top)
  const hh = EDIT.hover && !EDIT.hover.dead && EDIT.hover !== edSelHandle() ? EDIT.hover : null;
  const olPts = (ol: EditorOutline) => ol.closed ? (ol.pad ? padPoly(ol.pts, ol.pad) : ol.pts) : capsule(ol.pts, ol.w! / 2 + 0.2);   // lines get a band drawn round them
  if (hh) { const ol = edOutline(hh); if (ol) ov.add(edRibbon(olPts(ol), true, 0.12, M.hover, { order: 23, lift: 0.12 })); }
  const sh = edSelHandle();
  if (sh) {
    const ol = edOutline(sh);
    if (ol) { const m = edRibbon(olPts(ol), true, 0.16, M.sel, { order: 24, lift: 0.14 }); ov.add(m); EDIT.selMesh = m; }
    if (AK[sh.obj.kind].multi && sh.o) for (const [x, z] of sh.o.pts!) { const s = new THREE.Mesh(EDIT.dotGeo, M.dot); s.userData.keepGeo = true; s.position.set(x, terrainH(x, z) + 0.3, z); s.renderOrder = 25; ov.add(s); }
  }
  // a line being drawn
  const T = EDIT.tool;
  if (T && T.multi && T.pts.length) {
    const pts = T.pts.slice(); if (T.cur) pts.push([T.cur.x, T.cur.z]);
    if (pts.length > 1) {   // the line itself, thin, and the band it will cover
      ov.add(edRibbon(pts, false, 0.14, M.draw, { order: 24, lift: 0.12, round: true }));
      const w = T.kind === 'path' ? 2.4 : AK[T.kind].r * 2;
      ov.add(edRibbon(capsule(pts, w / 2), true, 0.1, M.draw, { order: 24, lift: 0.12, dash: 0.7, step: 0.35 }));
    }
    for (const [x, z] of T.pts) { const s = new THREE.Mesh(EDIT.dotGeo, M.dot); s.userData.keepGeo = true; s.position.set(x, terrainH(x, z) + 0.3, z); s.renderOrder = 25; ov.add(s); }
  }
  EDIT.ver = AREAS.version;
}
