// ---- fire & light -----------------------------------------------------------------------------------------------------
const FLAME_KIND: Record<string, string> = { warm: 'hearth', white: 'forge', blue: 'ghost', violet: 'gloam' };
akind('campfire', { cat: 'Fire & light', icon: 'fire', desc: 'A ring of stones and a fire your lantern can kindle or draw from.', named: true, r: 0.7, lift: true, clearGrass: 1.1, scale: AP.num(1, 0.5, 2.5, 0.1),
  props: { state: AP.en('lit', ['lit', 'unlit'], { bare: true, label: 'fire' }) },
  build(h: EditorHandle, o: EditorResolved) {
    const s = o.s;
    inF(o, () => {
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; sph(Math.cos(a) * 0.55 * s, 0.05, Math.sin(a) * 0.55 * s, q2(rnd(0.11, 0.16) * s), vary(0x8a857c, 0.12), PAT.STONE, { det: 0, jit: 0.25, sy: 0.7 }); }
      box(-0.12 * s, 0, 0, 0.6 * s, 0.1 * s, 0.12 * s, WOOD.black, PAT.BARK, { ry: 0.45 }); box(0.1 * s, 0, 0.04, 0.55 * s, 0.1 * s, 0.12 * s, WOOD.dark, PAT.BARK, { ry: -0.5 });
      box(0, -0.01, 0, 0.9 * s, 0.02, 0.9 * s, 0x2a2420, PAT.NOISE, { occ: 0 });
      colCirc(0, 0, 0.55 * s, -0.2, 0.45);
    });
    kfire(h.fid, 'hearth', o.x, o.y + 0.1 * s, o.z, { s: 0.9 * s, lit: o.P.state! === 'lit', label: o.name || 'the campfire', teach: false });
  } });
akind('brazier', { cat: 'Fire & light', icon: 'fire', desc: 'An iron fire basket on a stone foot. Its flame can be any colour.', named: true, r: 0.4, lift: true, rot: false,
  props: { state: AP.en('lit', ['lit', 'unlit'], { bare: true, label: 'fire' }), flame: AP.en('warm', Object.keys(FLAME_KIND)) },
  build(h: EditorHandle, o: EditorResolved) { const f = brazier(o.x, o.z, { y: o.y, id: h.fid, kind: FLAME_KIND[o.P.flame!], lit: o.P.state! === 'lit', label: o.name || 'the brazier' }); f.teach = false; } });
akind('wayfire', { cat: 'Fire & light', icon: 'wayfire', desc: 'A stone wayfire. Kindle it and you can travel here from the map — and the gloam keep away.', named: true, r: 0.8, clearGrass: 1.4,
  props: { state: AP.en('unlit', ['lit', 'unlit'], { bare: true, label: 'fire' }) },
  build(h: EditorHandle, o: EditorResolved) {
    const y = o.y;
    B.push(o.x, y, o.z, o.ry);
    cyl(0, -0.3, 0, 0.62, 0.72, 0.5, 8, 0x8a857c, PAT.STONE);
    cyl(0, 0.2, 0, 0.3, 0.38, 1.5, 8, 0x9a948a, PAT.STONE);
    for (let i = 0; i < 4; i++) box(Math.cos(i * PI / 2) * 0.33, 0.7, Math.sin(i * PI / 2) * 0.33, 0.06, 0.6, 0.06, 0x6a665e, PAT.STONE, { ry: i * PI / 2 });
    lathe(0, 1.7, 0, [[0.001, 0], [0.3, 0.02], [0.46, 0.22], [0.42, 0.26], [0.001, 0.12]], 10, 0x6a665e, PAT.STONE);
    box(0, 0.9, 0.36, 0.3, 0.3, 0.04, 0xd8b060, 0, { em: -1.2, occ: 0 });
    B.pop();
    addCircW(o.x, o.z, 0.5, y - 0.5, y + 2);
    MAPDOTS.push({ x: o.x, z: o.z, r: 1.6, c: '#ffcf7a' });
    kfire(h.fid, 'wayfire', o.x, y + 1.95, o.z, { s: 0.8, label: o.name || h.area.hdr!.name, wayfire: true, lit: o.P.state! === 'lit' });
  } });
akind('lamppost', { cat: 'Fire & light', icon: 'lamp', label: 'Lamp post', desc: 'A lantern on a post that lights itself at dusk.', r: 0.3, sticky: true, build(h: EditorHandle, o: EditorResolved) { inF(o, () => lampPost(0, 0, { int: 7 })); } });
akind('torch', { cat: 'Fire & light', icon: 'torch', desc: 'A burning torch on a post, day and night.', r: 0.2, sticky: true, lift: true,
  build(h: EditorHandle, o: EditorResolved) { inF(o, () => { cyl(0, 0, 0, 0.05, 0.07, 1.5, 6, WOOD.dark, PAT.BARK); lathe(0, 1.45, 0, [[0.001, 0], [0.09, 0.02], [0.13, 0.16], [0.001, 0.1]], 8, MET.iron, PAT.METAL); fire(0, 1.55, 0, 0.3, { int: 3.5, range: 6 }); colCirc(0, 0, 0.1, 0, 1.6); }); } });
akind('candles', { cat: 'Fire & light', icon: 'candle', desc: 'A cluster of candles.', r: 0.3, sticky: true, lift: true, rot: false,
  props: { count: AP.int(5, 1, 12) },
  build(h: EditorHandle, o: EditorResolved) { inF(o, () => { for (let i = 0; i < o.P.count!; i++) { const a = i * 2.4, d = i === 0 ? 0 : 0.08 + Math.sqrt(i) * 0.07; candle(Math.cos(a) * d, 0, Math.sin(a) * d, { h: q2(rnd(0.08, 0.26)), holder: false }); } light(0, 0.4, 0, { color: 0xffb35a, int: 1.8, range: 4.5, glow: 0.5, flick: 0.25 }); }); } });
akind('light', { cat: 'Fire & light', icon: 'light', desc: 'A light with nothing to see: a glow to set the mood.', r: 0.4, rot: false, lift: false,
  props: { color: AP.col('#ffb060'), strength: AP.num(6, 0.5, 20, 0.5), range: AP.num(8, 2, 30, 0.5), height: AP.num(1.5, 0, 12, 0.1), when: AP.en('always', ['always', 'night']), glow: AP.en('yes', ['yes', 'no'], { label: 'glow' }) },
  build(h: EditorHandle, o: EditorResolved) { inF(o, () => light(0, o.P.height!, 0, { color: hexc(o.P.color!), int: o.P.strength!, range: o.P.range!, glow: o.P.glow! === 'yes' ? 0.8 : 0, night: o.P.when! === 'night' ? 1 : 0, flick: 0.08, prio: 1 })); } });
const LANTERN_COLS: Record<string, number[]> = { festival: [0xff6a3a, 0xffc04a, 0x8adf6a, 0x6ab8ff, 0xd88aff], warm: [0xffb04a, 0xff8a3a, 0xffd07a], blue: [0x6ab8ff, 0x8ad0ff, 0xbfe0ff], green: [0x7affa0, 0xb0ff8a] };
akind('lanterns', { cat: 'Fire & light', icon: 'lanterns', desc: 'Strings of paper lanterns between posts — click post by post.', multi: true, r: 0.4, rot: false,
  props: { colors: AP.en('festival', Object.keys(LANTERN_COLS), { label: 'colours' }) },
  build(h: EditorHandle, o: EditorResolved) {
    const pts = o.pts!, pal = LANTERN_COLS[o.P.colors!], top = 2.75;
    for (const [x, z] of pts) { const y = terrainH(x, z); cyl(x, y - 0.2, z, 0.06, 0.08, 3.05, 6, WOOD.dark, PAT.BARK); sph(x, y + 2.85, z, 0.09, MET.iron, PAT.METAL, { det: 0 }); addCircW(x, z, 0.1, y - 0.5, y + 3); }
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0);
      if (L < 0.5) continue;
      const ls = festivalLine([x0, terrainH(x0, z0) + top, z0], [x1, terrainH(x1, z1) + top, z1], Math.min(0.6, L * 0.06), Math.max(3, Math.round(L / 0.9)), pal);
      for (const l of ls) addEmitter(l.p.x, l.p.y, l.p.z, { color: l.c, int: 0, glow: 0.32, night: 1, flick: 0.04 });
      const m = ls[Math.floor(ls.length / 2)]; if (m) addEmitter(m.p.x, m.p.y - 0.3, m.p.z, { color: 0xffb060, int: 2.4, range: 6, glow: 0, night: 1, flick: 0.05 });
    }
  } });
