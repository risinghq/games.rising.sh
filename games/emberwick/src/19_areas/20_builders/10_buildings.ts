// ---- buildings ------------------------------------------------------------------------------------------------------
const HOUSE: Record<string, EditorHouseStyle> = {
  cottage: { size: [8, 6], ext: 0xebe1ca, extPat: PAT.PLASTER, int: 0xe2d6bc, intPat: PAT.PLASTER, timber: 0x5a3d26, plinth: 0x8b857a, roof: 'thatch', roofC: 0xc4a052, door: 0x6a3a5a, shutters: true, flowers: true },
  timber: { size: [9, 7], ext: 0xeadcbc, extPat: PAT.PLASTER, int: 0xd9c9a6, intPat: PAT.PLASTER, timber: 0x4a3020, plinth: 0x8b857a, roof: 'tile', roofC: 0xb4553a, door: 0x6b3a24, shutters: true },
  stone: { size: [8, 6.5], ext: 0x9a948a, extPat: PAT.STONE, int: 0xd8ccb0, intPat: PAT.PLASTER, timber: null, plinth: null, roof: 'slate', roofC: 0x5d5f66, door: 0x3a4a5a },
  brick: { size: [9, 7], ext: 0x9c4a34, extPat: PAT.BRICK, int: 0xe6d5b8, intPat: PAT.PLASTER, timber: null, plinth: 0x7a746c, roof: 'tile', roofC: 0x8a3a2a, door: 0x2a4a3a, shutters: true },
  barn: { size: [10, 8], ext: 0x8a3a2a, extPat: PAT.PLANK, int: 0x7a5a3a, intPat: PAT.PLANK, timber: null, plinth: null, roof: 'slate', roofC: 0x5a4a3a, door: 0x4a2a1a },
};
const INSIDE_SUB: Record<string, string> = { home: 'Home', shop: 'Shop', tavern: 'Tavern', empty: 'Empty house' };
function winsAlong(len: number, avoid: number[]): number[] {
  const out: number[] = [], n = Math.max(1, Math.floor((len - 1.2) / 2.6));
  for (let i = 0; i < n; i++) { const x = Math.round((-len / 2 + (i + 0.5) * len / n) * 10) / 10; if (!avoid.some((a) => Math.abs(a - x) < 1.45)) out.push(x); }
  return out;
}
function houseDims(P: EditorProps, v: string) {
  const size = P.size as EditorPoint;
  const W = clamp(size[0], 4, 18), D = clamp(size[1], 4, 14);
  const floors = P.floors! >= 2 && D >= 6 && W >= 6 && v !== 'barn' ? 2 : 1;
  return { W, D, floors };
}
function buildHouse(h: EditorHandle, o: EditorResolved) {
  const P = o.P, v = o.variant, st = HOUSE[v];
  const { W, D, floors } = houseDims(P, v);
  const t = v === 'barn' ? 0.25 : 0.3, ix = W / 2 - t, iz = D / 2 - t;
  const levels = floors === 2 ? [0.2, 3.1] : [v === 'barn' ? 0.12 : 0.2];
  const wallTop = floors === 2 ? 5.8 : v === 'barn' ? 4.0 : 3.0;
  const ext = P.wall! ? hexc(P.wall!) : st.ext, roofC = P.roofcolor! ? hexc(P.roofcolor!) : st.roofC, doorC = P.door! ? hexc(P.door!) : st.door;
  const style = { ext, extPat: st.extPat, int: st.int, intPat: st.intPat, timber: st.timber ?? undefined, plinth: st.plinth ? { h: 0.55, c: st.plinth } : undefined, trim: st.timber ?? 0x4a3020, sill: 0x6e4a2e };
  const hearth = v === 'barn' ? 'none' : P.hearth!;
  // roof
  const axis = W >= D ? 'x' : 'z', RD = axis === 'x' ? D : W, RW = axis === 'x' ? W : D;
  const rt = P.roof! || st.roof;
  let roof: GeomRoof, rise: number;
  if (rt === 'hip') { roof = { type: 'hip', pitch: 30, oh: 0.5, c: roofC, pat: PAT.TILE }; rise = (Math.min(W, D) / 2 + 0.5) * Math.tan(30 * DEG); }
  else {
    const pitch = rt === 'thatch' ? 46 : rt === 'slate' ? 40 : 38;
    roof = { type: rt === 'thatch' ? 'thatch' : 'gable', axis, pitch, oh: rt === 'thatch' ? 0.7 : 0.55, c: roofC, pat: rt === 'thatch' ? PAT.THATCH : rt === 'slate' ? PAT.SLATE : PAT.TILE, timber: st.timber ?? undefined, gableWindow: floors === 1 && RW >= 8 && rt !== 'thatch' && v !== 'barn' };
    if (v === 'barn') { roof.gableColor = ext; roof.gablePat = PAT.PLANK; }
    rise = (RD / 2) * Math.tan(pitch * DEG);
  }
  // openings: the door is always on the house's own south wall (turn the house to face it elsewhere)
  const open: Record<string | number, [number, GeomOpening][]> = { S: [], N: [], E: [], W: [] };
  const dx = v === 'barn' || W < 6 ? 0 : -Math.round(W * 1.7) / 10;
  if (v === 'barn') {
    open.S.push([0, { type: 'open', x: 0, w: Math.min(3.6, W - 2.4), b: 0, h: 3.2 }]);
    open.E.push([0, wn(1.2, { w: 0.8, b: 1.8, h: 0.8 })]); open.W.push([0, wn(-1.2, { w: 0.8, b: 1.8, h: 0.8 })]);
  } else {
    const wo = st.shutters ? { shutters: doorC } : {};
    open.S.push([0, dr(dx, 1.1, { color: doorC })]);
    for (const x of winsAlong(W, [dx])) open.S.push([0, wn(x, { ...wo, flowers: !!st.flowers })]);
    for (const x of winsAlong(W, [])) open.N.push([0, wn(x, wo)]);
    for (const x of winsAlong(D - 2 * t, [])) { open.E.push([0, wn(x, { w: 0.9, ...wo })]); if (hearth === 'none') open.W.push([0, wn(x, { w: 0.9, ...wo })]); }
    if (floors === 2) {
      for (const k of ['S', 'N']) for (const x of winsAlong(W, [])) open[k].push([1, wn(x, { w: 0.9, h: 1.1, b: 0.9, ...wo, flowers: k === 'S' && !!st.flowers })]);
      for (const x of winsAlong(D - 2 * t, [])) open.W.push([1, wn(x, { w: 0.9, h: 1.1, b: 0.9, ...wo })]);
    }
  }
  const sx = ix - 0.62;   // stairs up the east wall
  const stairsSpec: GeomStair[] = floors === 2 ? [{ from: 0, x: sx, z: 0, ry: 0, w: 1.1, len: 3.6, open: 'L', rails: [[sx - 0.68, -1.85, sx - 0.68, 1.6], [sx - 0.68, -1.85, ix, -1.85]] }] : [];
  const label = o.name ? `the hearth of ${o.name}` : 'the hearth';
  const ctx: HouseFurnishContext = { h, P, v, W, D, t, ix, iz, dx, floors, levels, wallTop, hearth, label, sx, fire: null };
  const spec: GeomRectSpec = {
    id: h.fid, name: o.name || ({ cottage: 'Cottage', timber: 'Timber house', stone: 'Stone house', brick: 'Brick house', barn: 'Barn' } as Record<string, string>)[v] || 'House',
    sub: P.title! || (v === 'barn' ? 'Barn' : INSIDE_SUB[P.inside! || 'home']), x: o.x, z: o.z, rot: o.rot, y: h.y0, noPad: true, foundDepth: h.found ?? 0.6,
    w: W, d: D, t, levels, wallTop, floorNames: floors === 2 ? ['Downstairs', 'Upstairs'] : [v === 'barn' ? 'Barn' : 'Inside'], mapColor: roofC, openAir: v === 'barn',
    style, open, roof, stairs: stairsSpec,
    chimneys: hearth !== 'none' ? [{ x: -W / 2 + 0.45, z: 0, from: wallTop - 0.5, top: wallTop + rise + 0.55, w: 0.8, d: 1.0 }] : [],
    floorC: v === 'barn' ? 0x8a7a5a : undefined, floorPat: v === 'barn' ? PAT.STRAW : undefined,
    onWall: (_building: Building, side: GeomWallSide | number, floor: number) => { if (side === 'S' && floor === 0 && v !== 'barn') { const lx = dx + 1.0 < W / 2 - 0.5 ? dx + 1.0 : dx - 1.0; wallLantern(lx, 1.95, 0.15, 0, { int: 4.5 }); } },
    furnish: (building: Building, floor: number) => furnishHouse(building, floor, ctx),
  };
  const s0 = SMOKES.length;
  const b = buildRect(spec);
  for (let i = s0; i < SMOKES.length; i++) SMOKES[i].when = () => !!(ctx.fire && ctx.fire.lit);
  h.building = b; h.fp = b.footprint ?? undefined;
  return b;
}
interface HouseFurnishContext {
  h: EditorHandle; P: EditorProps; v: string; W: number; D: number; t: number; ix: number; iz: number;
  dx: number; floors: number; levels: number[]; wallTop: number; hearth: string; label: string; sx: number;
  fire: ReturnType<typeof fireplace> | null;
}
function furnishHouse(_building: Building, f: number, c: HouseFurnishContext) {
  const { ix, iz, P, v } = c, two = c.floors === 2;
  const ceil = (f + 1 < c.levels.length ? c.levels[f + 1] - 0.24 : c.wallTop) - c.levels[f];
  const lamp = (x = 0, z = 0.2, int = 3.2) => lanternHang(x, ceil - 0.45, z, { night: 0, int, range: 7, chain: 0.25 });
  const blanket = pick([0x8a4a6a, 0x2a4a6a, 0x6a7a3a, 0x8c2f2f, 0x7a5a2a]), rugC = pick([0x6a3a5a, 0x8a2f2a, 0x3a5a6a, 0x7a4a2a]), chairC = pick([0x6a5a3a, 0x7a2f2a, 0x3a5a6a]);
  if (v === 'barn') {
    hayBale(-ix + 0.6, -iz + 0.4, 0); hayBale(-ix + 0.6, -iz + 1.1, 0.04); hayBale(-ix + 0.62, -iz + 0.75, PI / 2, 0.5);
    hayBale(ix - 0.6, -iz + 0.4, 0); hayBale(ix - 0.62, -iz + 1.1, -0.05);
    if (ix > 4) cart(0.3, -iz * 0.3, 0.2);
    barrel(-ix + 0.5, iz - 0.6); barrel(-ix + 1.12, iz - 0.5, { h: 0.7, r: 0.26 });
    lanternHang(0, ceil - 0.9, 0, { night: 0, int: 3, range: 7, chain: 0.6 });
    return;
  }
  if (f === 0) {
    if (c.hearth !== 'none') {
      const fw = Math.max(1.2, Math.min(1.8, iz * 2 - 1.3));
      c.fire = fireplace(-ix + 0.45, 0, PI / 2, { w: fw, d: 0.8, ch: ceil - 0.02, int: 8, pot: P.inside !== 'shop', kf: c.h.fid + ':hearth', lit: c.hearth === 'lit', label: c.label });
      if (c.fire) c.fire.teach = false;   // a home-made hearth fills the lantern but teaches nothing
    }
    const H = c.hearth !== 'none';
    if (P.inside! === 'home') {
      if (H) { rug(-ix + 1.7, 0, PI / 2, 2.0, 1.5, rugC); if (iz > 2.0) armchair(-ix + 1.75, Math.min(0.95, iz - 0.75), -PI / 2 + 0.35, chairC); }
      const tx = two ? Math.min(0.5, c.sx - 1.9) : ix * 0.22, tz = -Math.min(0.5, iz * 0.2);
      table(tx, tz, 0, 1.2, 0.75); chair(tx, tz + 0.62, PI); if (!two || tx + 1.0 < c.sx - 0.75) chair(tx + 0.8, tz, -PI / 2);
      candle(tx + 0.15, 0.78, tz - 0.05, { light: true }); mug(tx - 0.25, 0.78, tz + 0.1); plate(tx - 0.05, 0.78, tz + 0.15, 'bread');
      if (!two) { if (ix >= 2.6) bed(ix - 1.15, -iz + 0.62, PI / 2, { len: 1.9, blanket }); if (ix >= 3.2) dresser(-ix * 0.15, -iz + 0.3, 0); }
      else if (ix >= 3) dresser(-ix * 0.2, -iz + 0.3, 0);
      hangingHerbs(tx, ceil - 0.02, tz - 0.9, 4);
      if (!two && ix >= 3) { barrel(ix - 0.45, iz - 0.45, { top: 'apples' }); sack(ix - 1.15, iz - 0.4, 0.3); }
      lamp(tx, 0.4);
    } else if (P.inside! === 'shop') {
      const cl = Math.min(2.8, ix * 1.1), cx = -ix * 0.1, cz = -iz * 0.15;
      counter(cx, cz, 0, cl);
      candle(cx + cl * 0.35, 1.05, cz, { light: true });
      for (let i = 0; i < 3; i++) jar(cx - cl * 0.3 + i * 0.25, 1.05, cz - 0.1, pick([0xc9b48a, 0x9e6a3c, 0x7d8a5a, 0xb05a3a]));
      shelfUnit(-ix * 0.45, -iz + 0.22, 0, 1.6, 2.0, 'mixed');
      if (!two) shelfUnit(ix * 0.45, -iz + 0.22, 0, 1.6, 2.0, 'mixed');
      crate(-ix + 0.45, iz - 0.45, 0.2, 0.55, { fill: 'apples' });
      if (!two) { barrel(ix - 0.45, iz - 0.45, { top: 'apples' }); sack(ix - 0.5, iz - 1.2, 0.4); }
      lamp(cx, 0.6);
    } else if (P.inside! === 'tavern') {
      const cl = Math.min(3.2, ix * 1.1), cx = two ? Math.min(ix * 0.1, c.sx - 1.4 - cl / 2) : ix * 0.1;
      counter(cx, -iz + 1.05, 0, cl);
      kegRack(cx, -iz + 0.35, 0, Math.max(2, Math.min(4, Math.floor(cl / 0.7))));
      for (let i = 0; i < 3; i++) mug(cx - cl * 0.3 + i * cl * 0.3, 1.05, -iz + 1.0);
      const tables = [[-ix * 0.25, iz * 0.4]]; if (!two && ix > 3) tables.push([ix * 0.45, iz * 0.35]);
      for (const [x, z] of tables) { roundTable(x, z, 0.55); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.5; stool(x + Math.cos(a) * 0.9, z + Math.sin(a) * 0.9); } candle(x, 0.76, z, { light: true }); mug(x + 0.2, 0.76, z - 0.1); }
      chandelier(0, ceil - 0.15, 0.2, 0.55, 6, { int: 6, chain: 0.3 });
    } else lamp();
  } else {   // upstairs: a bedroom, kept to the west side, clear of the stairwell
    bed(-ix + 1.15, -iz + 0.62, PI / 2, { len: 1.9, blanket });
    nightstand(-ix + 0.35, -iz + 1.55, PI / 2);
    if (ix > 3.4) bed(-ix + 3.3, -iz + 0.62, PI / 2, { len: 1.9, blanket: pick([0x2a4a6a, 0x6a7a3a, 0x8c2f2f]) });
    rug(-ix * 0.35, 0.4, 0, 2.2, 1.4, rugC);
    chest(-ix + 0.6, iz - 0.55, PI / 2);
    if (iz > 2.6) wardrobe(-ix + 0.32, iz - 1.8, PI / 2);
    plantPot(-ix * 0.1, iz - 0.3);
    lamp(-ix * 0.3, 0);
  }
}
akind('house', { cat: 'Buildings', icon: 'house', desc: 'A house you can walk into. The door is on its south side: turn it to face the way you want.', variants: Object.keys(HOUSE), def: 'cottage', named: true, r: 4, order: 0,
  props: {
    title: AP.str({ label: 'subtitle' }),
    size: AP.size((v: string) => HOUSE[v as keyof typeof HOUSE].size.slice(), [4, 4], [18, 14]),
    floors: AP.int(1, 1, 2),
    roof: AP.en((v: string) => HOUSE[v as keyof typeof HOUSE].roof, ['thatch', 'tile', 'slate', 'hip']),
    wall: AP.col((v: string) => fmtc(HOUSE[v as keyof typeof HOUSE].ext), { label: 'walls' }), roofcolor: AP.col((v: string) => fmtc(HOUSE[v as keyof typeof HOUSE].roofC), { label: 'roof colour' }), door: AP.col((v: string) => fmtc(HOUSE[v as keyof typeof HOUSE].door)),
    inside: AP.en('home', ['home', 'shop', 'tavern', 'empty']),
    hearth: AP.en((v: string) => v === 'barn' ? 'none' : 'lit', ['lit', 'unlit', 'none']),
    level: AP.en('yes', ['yes', 'no'], { label: 'level the ground' }),
  },
  pickR: (P: EditorProps) => { const size = P.size as EditorPoint; return Math.hypot(size[0], size[1]) / 2; },
  ground(h: EditorHandle, o: EditorResolved) {
    const { W, D } = houseDims(o.P, o.variant);
    if (o.P.level! === 'yes') {
      h.y0 = levelAt(o.x, o.z, o.ry, W / 2, D / 2);
      h.pads.push(addPad({ x: o.x, z: o.z, ry: o.ry, hx: W / 2, hz: D / 2, m: 1.2, f: 3.5, y: h.y0 }));
    } else { const [lo, hi] = rangeAt(o.x, o.z, o.ry, W / 2, D / 2); h.y0 = Math.round(hi * 20) / 20; h.found = hi - lo + 0.6; }
    clearVeg(h, obbTest(o.x, o.z, o.ry, W / 2 + 1.4, D / 2 + 1.4));
    h.gb = boundsAround(o.x, o.z, Math.hypot(W, D) / 2 + 5);
  },
  build: buildHouse,
});
akind('stall', { cat: 'Buildings', icon: 'stall', label: 'Market stall', desc: 'A striped market stall with goods on the counter.', r: 1.6, order: 0, clearGrass: 1.8,
  props: { cloth: AP.col('#b83a30'), goods: AP.en('produce', ['produce', 'cloth', 'pots', 'none']) },
  build(h: EditorHandle, o: EditorResolved) { inF(o, () => marketStall(0, 0, 0, { cloth: hexc(o.P.cloth!), goods: o.P.goods! === 'none' ? 'empty' : o.P.goods! })); h.fp = rectWorld(o, 2.8, 1.6); } });
akind('well', { cat: 'Buildings', icon: 'well', desc: 'A stone well with a little roof.', r: 1.2, order: 0, clearGrass: 1.6, build(h: EditorHandle, o: EditorResolved) { inF(o, () => well(0, 0)); } });
akind('tent', { cat: 'Buildings', icon: 'tent', desc: 'A canvas tent on poles.', r: 1.8, order: 0, clearGrass: 1.8,
  props: { color: AP.col('#d8ccb0') },
  build(h: EditorHandle, o: EditorResolved) {
    const c = hexc(o.P.color!), w = 2.6, d = 3.2, hh = 1.9, half = w / 2, ang = Math.atan2(hh, half), sl = Math.hypot(hh, half);
    inF(o, () => {
      for (const s of [-1, 1]) { B.push(s * half / 2, hh / 2, 0, 0, 0, -s * ang); box(0, -0.02, 0, sl + 0.08, 0.04, d, s < 0 ? c : shade(c, 0.9), PAT.NOISE); B.pop(); }
      tris([-half, 0, -d / 2, half, 0, -d / 2, 0, hh, -d / 2], shade(c, 0.85), PAT.NOISE);
      tris([-half, 0, -d / 2, 0, hh, -d / 2, half, 0, -d / 2], shade(c, 0.85), PAT.NOISE);
      for (const s of [-1, 1]) tris([s * half, 0, d / 2, s * 0.18, hh * 0.86, d / 2 + 0.06, s * 0.5, 0, d / 2 + 0.5], shade(c, 0.95), PAT.NOISE);
      for (const zz of [-d / 2 - 0.05, d / 2 + 0.05]) cyl(0, 0, zz, 0.035, 0.04, hh + 0.25, 5, WOOD.dark, PAT.BARK);
      box(0, 0.0, 0, w - 0.2, 0.02, d - 0.2, 0x6a5a3a, PAT.RUG, { uv: 2, occ: 0 });
      colBox(0, 0, w, d, 0, hh);
    });
    h.fp = rectWorld(o, w, d);
  } });
