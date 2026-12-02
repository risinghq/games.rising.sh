function buildRect(s: GeomRectSpec) {
  const W= s.w, D = s.d, t = s.t ?? 0.3, L = s.levels, nF = L.length, ry = (s.rot || 0) * DEG;
  if (s.y === undefined) s.y = padLevel(s.x, s.z, ry, W / 2, D / 2);   // level the ground the building stands on
  if (!s.noPad) addPad({ x: s.x, z: s.z, ry, hx: W / 2, hz: D / 2, m: s.padM ?? 1.6, f: s.padF ?? 5, y: s.y });
  const b= new Building(s);
  b.footprint = [b.local(-W / 2, -D / 2), b.local(W / 2, -D / 2), b.local(W / 2, D / 2), b.local(-W / 2, D / 2)];
  const iw= W - 2 * t, id = D - 2 * t;
  const zIn= rectPts(0, 0, iw - 0.1, id - 0.1).map((p) => b.local(p[0], p[1]));
  const zOut= rectPts(0, 0, iw + 0.25, id + 0.25).map((p) => b.local(p[0], p[1]));
  b.zone = zIn; b.zoneOut = zOut;
  const sides: Record<GeomWallSide, { pos: GeomVec2; ry: number; len: number; conv: (v: number) => number }> = {
    S: { pos: [0, D / 2 - t / 2], ry: 0, len: W, conv: (x: number) => x },
    N: { pos: [0, -D / 2 + t / 2], ry: PI, len: W, conv: (x: number) => -x },
    E: { pos: [W / 2 - t / 2, 0], ry: PI / 2, len: D - 2 * t, conv: (z: number) => -z },
    W: { pos: [-W / 2 + t / 2, 0], ry: -PI / 2, len: D - 2 * t, conv: (z: number) => z },
  };
  const style= (f: number) => (f > 0 && s.styleUp) ? s.styleUp : s.style;
  // walls
  for (let f= 0; f < nF; f++) {
    const y0= f === 0 ? 0 : L[f], y1 = f + 1 < nF ? L[f + 1] : s.wallTop;
    b.walls[f] = {};
    for (const k of ['S', 'N', 'E', 'W'] as GeomWallSide[]) {
      const sd= sides[k];
      if (s.skipWall && s.skipWall.includes(k + f)) continue;
      b.frame();
      B.push(sd.pos[0], 0, sd.pos[1], sd.ry);
      const g= b.group(`w${f}${k}`, { kind: 'wall', floor: f, plane: planeHere(sd.len / 2), side: k, ghost: 0.12 });
      b.walls[f][k] = g;
      const ops= ((s.open && s.open[k]) || []).filter((e) => e[0] === f).map((e) => ({ ...e[1], x: sd.conv(e[1].x), b: L[f] + (e[1].b ?? 0) - y0 }));
      buildWall(sd.len, y0, y1, t, ops, style(f), g, { ground: f === 0, floorY: L[f] - y0 });
      const timber= style(f).timber, plinth: GeomWallStyle['plinth'] = style(f).plinth;
      if (timber && (k === 'S' || k === 'N')) {
        const tb= f === 0 && plinth ? plinth.h : y0;
        for (const e of [-1, 1]) box(e * (W / 2 - 0.08), tb, t / 2 + 0.03, 0.18, y1 - tb, 0.07, timber, PAT.PLANK);
      }
      if (s.onWall) s.onWall(b, k, f, g);
      B.pop();
    }
  }
  // foundation + ground floor boards
  b.frame(); B.to(b.base.batch);
  if (s.cellar) {
    // hollow foundation ring and a floor slab with the cellar stairwell left open
    const fo= s.found ?? 0x8b857a, ft = t + 0.06, fh = 0.6 + L[0] - 0.06;
    for (const sz of [-1, 1]) box(0, -0.6, sz * (D / 2 - ft / 2 + 0.06), W + 0.12, fh, ft, fo, PAT.STONE);
    for (const sx of [-1, 1]) box(sx * (W / 2 - ft / 2 + 0.06), -0.6, 0, ft, fh, D - 2 * ft + 0.14, fo, PAT.STONE);
    const [hx0, hz0, hx1, hz1]= s.cellar.hole, hole: GeomVec2[] = [[hx0, hz0], [hx1, hz0], [hx1, hz1], [hx0, hz1]];
    slab(rectPts(0, 0, iw, id), [hole], L[0] - 0.3, 0.3, s.floorC ?? WOOD.mid, s.floorPat ?? PAT.PLANK);
    walkPoly(rectPts(0, 0, iw + 0.02, id + 0.02), L[0], [hole]);
    addCarve(hole.map((p) => b.local(p[0], p[1])));
    B.to(b.furnGroup(0).batch); B.occ = 0;
    for (const r of s.cellar.rails || []) railing(r[0], r[1], r[2], r[3], L[0]);
    B.occ = 1; B.to(b.base.batch);
  } else {
    box(0, -(s.foundDepth ?? 0.6), 0, W + 0.12, (s.foundDepth ?? 0.6) + L[0] - 0.06, D + 0.12, s.found ?? 0x8b857a, PAT.STONE);
    box(0, L[0] - 0.06, 0, iw, 0.06, id, s.floorC ?? WOOD.mid, s.floorPat ?? PAT.PLANK);
    walkRect(0, 0, iw + 0.02, id + 0.02, L[0]);
  }
  // door steps (walkable thresholds + a stone step outside)
  for (const k of ['S', 'N', 'E', 'W'] as GeomWallSide[]) for (const e of (s.open && s.open[k]) || []) {
    if (e[0] !== 0 || e[1].type !== 'door') continue;
    const sd= sides[k];
    b.frame(); B.push(sd.pos[0], 0, sd.pos[1], sd.ry); B.to(b.base.batch);
    const x= sd.conv(e[1].x);
    walkRect(x, 0.1, e[1].w + 0.1, t + 0.25, L[0]);
    box(x, 0, t / 2 + 0.3, e[1].w + 0.5, L[0] * 0.5, 0.55, 0x9a948a, PAT.STONE);
    walkRect(x, t / 2 + 0.3, e[1].w + 0.5, 0.55, L[0] * 0.5);
    B.pop();
  }
  // upper slabs with stair holes
  for (let f= 1; f < nF; f++) {
    b.frame();
    const g= b.slabGroup(f); B.to(g.batch); B.occ = 0;
    const holes= (s.stairs || []).filter((st) => st.from === f - 1).map((st) => rectPts(st.hx ?? st.x, st.hz ?? st.z, st.hw ?? st.holeW ?? st.w + 0.3, st.hl ?? st.len));
    const outer= rectPts(0, 0, iw, id);
    slab(outer, holes, L[f] - 0.24, 0.24, s.floorUpC ?? WOOD.light, PAT.PLANK);
    walkPoly(outer, L[f], holes);
    B.occ = 1;
  }
  // stairs
  for (const st of s.stairs || []) {
    b.frame(); const g= b.furnGroup(st.from); B.to(g.batch); B.occ = 0;
    stairs(st.x, st.z, st.ry, st.w, st.len, L[st.from], L[st.from + 1], { open: st.open ?? 'R', c: st.c });
    B.occ = 1;
    if (st.rails) {
      const g2= b.furnGroup(st.from + 1); B.to(g2.batch); B.occ = 0;
      for (const r of st.rails) railing(r[0], r[1], r[2], r[3], L[st.from + 1]);
      B.occ = 1;
    }
  }
  // interior partitions
  for (const p of s.parts || []) {
    const [x0, z0]= p.a, [x1, z1] = p.b, len = Math.hypot(x1 - x0, z1 - z0);
    const ang= Math.atan2(-(z1 - z0), x1 - x0);
    b.frame(); B.push((x0 + x1) / 2, 0, (z0 + z1) / 2, ang);
    const g= b.group(`p${p.f}_${x0}_${z0}`, { kind: 'iwall', floor: p.f, plane: planeHere(len / 2), ghost: 0.2 });
    const y0= L[p.f] - 0.02, y1 = p.f + 1 < nF ? L[p.f + 1] - 0.24 : s.wallTop;
    buildWall(len, y0, y1, 0.16, (p.ops || []).map((o) => ({ type: 'door', h: 2.15, b: 0.02, w: 1.0, ...o, x: o.d - len / 2 })), { ext: style(p.f).ext, int: p.c ?? style(p.f).int, intPat: p.pat ?? style(p.f).intPat, trim: WOOD.dark }, g, { interior: true });
    B.pop();
  }
  // roof
  b.frame(); B.to(b.roof.batch);
  const r= s.roof;
  if (r.type === 'gable' || r.type === 'thatch') {
    if (r.axis === 'z') B.push(0, 0, 0, PI / 2);
    const RW= r.axis === 'z' ? D : W, RD = r.axis === 'z' ? W : D;
    gableRoof(RW, RD, s.wallTop, r.pitch, r.oh, r.c, r.pat, { thick: r.type === 'thatch' ? 0.42 : 0.16, gableColor: r.gableColor ?? s.style.ext, gablePat: r.gablePat ?? s.style.extPat, timber: r.timber, gableWindow: r.gableWindow, fascia: r.fascia });
    if (r.axis === 'z') B.pop();
  } else if (r.type === 'hip') hipRoof(W, D, s.wallTop, r.pitch, r.oh, r.c, r.pat);
  for (const ch of s.chimneys || []) { b.frame(); B.to(b.roof.batch); chimney(ch.x, ch.z, ch.from ?? s.wallTop - 0.5, ch.top, ch.w, ch.d, ch.c, ch.pat); }
  if (s.roofExtra) { b.frame(); B.to(b.roof.batch); s.roofExtra(b); }
  // furniture
  if (s.furnish) for (let f= 0; f < nF; f++) b.furnish(f, (bb: Building, ff: number) => s.furnish?.(bb, ff));
  if (s.exterior) { b.frame(); B.to(OUT); B.ground = 0; s.exterior(b); B.ground = -1; }
  return b;
}

// ---- octagonal tower ------------------------------------------------------
