// ---- building it into the world --------------------------------------------------------------------------------------------
// every list a builder can add to; what an object added is remembered so it can be taken away again
const AREG = (): EditorWorldLists => ({
  cols: PHYS.cols, walks: PHYS.walks, emitters, fires: FIRES, smokes: SMOKES, bubblers: BUBBLERS, sparkles: SPARKLES, anims: ANIMS,
  kfires: KFIRES, chars: CHARS, animals: ANIMALS, spots: SPOTS, zones: COMBAT.zones, canopies: CANOPIES, mapdots: MAPDOTS,
  buildings: BUILDINGS, doors: DOORS, fades: fadeGroups, nograss: NO_GRASS, pads: PADS, paths: PATHS, carves: CARVES,
  reveals: REVEALS, breakables: BREAKABLES,
});
const AREA_REGISTRY_KEYS: EditorCaptureKey[] = Object.keys(AREG()) as EditorCaptureKey[];
function capture(fn: () => void): EditorCapture {   // runs a builder; whatever it added to the world's lists comes back (even if it failed halfway)
  const lists = AREG();
  const starts = Object.fromEntries(AREA_REGISTRY_KEYS.map((key) => [key, lists[key].length])) as Record<EditorCaptureKey, number>;
  const out = Object.fromEntries(AREA_REGISTRY_KEYS.map((key) => [key, []])) as unknown as EditorCapture;
  out.err = null;
  try { fn(); } catch (e: unknown) { out.err = e; }
  for (const key of AREA_REGISTRY_KEYS) {
    const captureList = <K extends EditorCaptureKey>(listKey: K) => { Object.assign(out, { [listKey]: lists[listKey].slice(starts[listKey]) }); };
    captureList(key);
  }
  return out;
}
function removeMany<T>(arr: T[], list: readonly T[] | null | undefined) { if (!list || !list.length) return; const s = new Set(list); let j = 0; for (let i = 0; i < arr.length; i++) if (!s.has(arr[i])) arr[j++] = arr[i]; arr.length = j; }
function release(cap: EditorCapture) {
  if (!cap) return;
  for (const c of cap.cols) gridRemove(PHYS.cgrid, c);
  for (const w of cap.walks) gridRemove(PHYS.wgrid, w);
  const lists = AREG();
  for (const key of AREA_REGISTRY_KEYS) {
    const releaseList = <K extends EditorCaptureKey>(listKey: K) => { removeMany<EditorWorldLists[K][number]>(lists[listKey], cap[listKey]); };
    releaseList(key);
  }
  if (CUT.b && cap.buildings.includes(CUT.b)) { CUT.b = null; CUT.f = 0; }
  for (const g of cap.fades) { g.mat.dispose(); if (g.glassMat) g.glassMat.dispose(); }
  for (const e of cap.chars) { e.root.visible = false; if (DLG.c === e) DLG.c = null; if (INTERACT.cur && INTERACT.cur.c === e) INTERACT.cur = null; }
}
function disposeGroup(g: THREE.Object3D) {
  g.traverse((m) => { if (m instanceof THREE.Mesh && !m.userData.keepGeo && m.geometry !== BLOB_GEO) m.geometry.dispose(); if (m instanceof THREE.InstancedMesh) m.dispose(); });
  if (g.parent) g.parent.remove(g);
}
function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null && 'message' in error) return String(error.message);
  return String(error);
}

const AREAS: EditorAreaManager = {
  list: [], root: null, mat: null, vegMat: null, version: 0, next: 1, loaded: false, saveT: null, cur: null, saveErr: null,
  init() {
    if (this.root) return;
    this.root = new THREE.Group(); this.root.name = 'areas';
    scene.add(this.root); SURF.push(this.root);
    this.mat = worldMat(); this.vegMat = worldMat({ rough: 0.9 });
  },
  boot() {
    this.init();
    let data: EditorSavedData | null = null;
    try { data = parseEditorSavedData(JSON.parse(localStorage.getItem(AREA_KEY) || 'null')); } catch { data = null; }
    if (data) {
      this.next = data.next || 1;
      for (const saved of data.areas) { const a: EditorArea = { id: saved.id || 'a' + this.next++, text: saved.text, hdr: null, objs: [], errs: [], handles: [] }; this.list.push(a); this.sync(a, true); }
      this.cur = data.cur ?? null;
    }
    this.loaded = true;
    initGlows();
  },
  save(now?: boolean) {
    if (this.saveT !== null) clearTimeout(this.saveT);
    const go = () => { try { localStorage.setItem(AREA_KEY, JSON.stringify({ v: 1, next: this.next, cur: EDITOR.currentAreaId ?? this.cur, areas: this.list.map((a) => ({ id: a.id, text: a.text })) })); } catch (e: unknown) { /* storage full or private: the editor says so */ this.saveErr = e; } };
    if (now) go(); else this.saveT = setTimeout(go, 350);
  },
  byId(id: string) { return this.list.find((a) => a.id === id); },
  add(text: string) {
    const a: EditorArea = { id: 'a' + this.next++, text, hdr: null, objs: [], errs: [], handles: [] };
    this.list.push(a); this.sync(a); this.save();
    return a;
  },
  remove(a: EditorArea) {
    let dirty: EditorBounds | null = null;
    for (const h of a.handles) { dirty = bUnion(dirty, h.gb); dirty = bUnion(dirty, h.grassB); this.destroy(h); }
    a.handles = [];
    this.list = this.list.filter((x) => x !== a);
    if (dirty) { const redo = new Set<EditorHandle>(); this.reground(dirty, redo); for (const h of redo) this.buildPass(h); refreshGrass(dirty.x0, dirty.x1, dirty.z0, dirty.z1); }
    initGlows(); this.version++; this.save();
  },
  setText(a: EditorArea, text: string) { if (a.text === text) return false; a.text = text; this.sync(a); this.save(); return true; },
  handles() { const out: EditorHandle[] = []; for (const a of this.list) out.push(...a.handles); return out; },
  at(x: number, z: number) { let best: EditorArea | null = null, bd = 1e9; for (const a of this.list) { if (!a.hdr) continue; const d = Math.hypot(x - a.hdr.x, z - a.hdr.z); if (d < a.hdr.r && d < bd) { bd = d; best = a; } } return best; },
  // text → world: rebuild only what changed (and whatever stands on ground that changed)
  sync(a: EditorArea, quiet?: boolean) {
    const P = aparse(a.text);
    if (P.hdr) a.hdr = P.hdr; else if (!a.hdr) a.hdr = { name: 'Unnamed place', x: 0, z: 0, r: 24, title: '' };
    a.objs = P.objs; a.errs = P.errs.slice();
    if (!P.hdr) a.errs.unshift({ line: 0, c0: 0, c1: 0, msg: 'The text should begin with an area line, like: area "Name" at 0, 0 radius 24', warn: true });
    if (P.more.length) a.errs.push({ line: P.more[0].line0, c0: 0, c1: 4, msg: 'A second area starts here, and nothing from here on is built. Each area has its own text: make a new area, or use Import to add several at once.' });
    // keys: a name if it has one, else kind + count; they make the ids of fires and folk
    const seen: Record<string, number> = {};
    for (const o of a.objs) { let k = o.name ? slug(o.name) : o.kind; if (!k) k = o.kind; seen[k] = (seen[k] || 0) + 1; o.key = seen[k] > 1 || !o.name ? `${k}-${seen[k]}` : k; }
    const sig = (o: EditorObject) => JSON.stringify([o.kind, o.variant, o.name, o.p, o.key, a.hdr!.x, a.hdr!.z, a.id, o.kind === 'wayfire' && !o.name ? a.hdr!.name : '']);
    const pool = new Map<string, EditorHandle[]>(); for (const h of a.handles) { const L = pool.get(h.sig); if (L) L.push(h); else pool.set(h.sig, [h]); }
    const next: EditorHandle[] = [], fresh: EditorHandle[] = [];
    for (const o of a.objs) {
      const s = sig(o), L = pool.get(s);
      if (L && L.length) { const h = L.shift()!; h.obj = o; next.push(h); }
      else { const h: EditorHandle = { area: a, obj: o, sig: s, fid: `a:${a.id}:${o.key}`, group: null, cap: null, gcap: null, veg: [], pads: [], paths: [], plants: new Map(), gb: null, grassB: null, bb: null }; next.push(h); fresh.push(h); }
    }
    let terr: EditorBounds | null = null, grass: EditorBounds | null = null;
    for (const L of pool.values()) for (const h of L) { terr = bUnion(terr, h.gb); grass = bUnion(grass, h.grassB); if (!quiet) this.forgetFires(h); this.destroy(h); }
    a.handles = next;
    fresh.sort((p, q) => AK[p.obj.kind].order - AK[q.obj.kind].order);
    for (const h of fresh) { this.groundPass(h); terr = bUnion(terr, h.gb); grass = bUnion(grass, h.grassB); }
    const redo = new Set(fresh);
    if (terr) this.reground(terr, redo);
    const order = [...redo].sort((p, q) => AK[p.obj.kind].order - AK[q.obj.kind].order);
    for (const h of order) this.buildPass(h);
    for (const ar of new Set(order.map((h: EditorHandle) => h.area))) this.settleFolk(ar);
    const gb = bUnion(terr, grass);
    if (gb) refreshGrass(gb.x0, gb.x1, gb.z0, gb.z1);   // last, once the houses are up (no grass grows indoors)
    if (!quiet) { initGlows(); SAFE.t = 0; }
    this.version++;
    return a;
  },
  // the ground changed under `b`: re-bake it, and take down anything that stood on it (to be built again)
  reground(b: EditorBounds, redo: Set<EditorHandle>) {
    terrainRefresh(b.x0, b.x1, b.z0, b.z1, true, true);
    for (const h of this.handles()) if (!redo.has(h) && h.cap && bHit(h.bb, b)) { this.unbuild(h); redo.add(h); }
  },
  resolve(h: EditorHandle) {
    const o = h.obj, K = AK[o.kind], a = h.area, P = aprops(o);
    const r: EditorResolved = { K, P, name: o.name, variant: o.variant || K.def || K.name, rot: o.p.rot || 0, ry: (o.p.rot || 0) * DEG, s: o.p.scale ?? (K.scale?.def as number | undefined) ?? 1, lift: o.p.y || 0, x: 0, z: 0, t: 0, y: 0 };
    if (K.multi) { const points = (o.p.points || []) as EditorPoint[]; r.pts = points.map(([x, z]) => [a.hdr!.x + x, a.hdr!.z + z]); r.x = r.pts[0][0]; r.z = r.pts[0][1]; }
    else { r.x = a.hdr!.x + o.p.at![0]; r.z = a.hdr!.z + o.p.at![1]; }
    r.t = terrainH(r.x, r.z);
    r.y = K.lift || !K.multi ? ystand(r.x, r.z, r.lift) : r.t;
    return r;
  },
  groundPass(h: EditorHandle) {
    const K = AK[h.obj.kind];
    const saved = R; R = makeRng(hashStr(h.fid + ':g'));
    h.gcap = capture(() => {
      const o = this.resolve(h);
      if (K.ground) K.ground(h, o);
      if (K.clearGrass) { NO_GRASS.push({ x: o.x, z: o.z, r: K.clearGrass }); h.grassB = boundsAround(o.x, o.z, K.clearGrass + 1); }
    });
    R = saved;
    if (h.gcap.err) { console.error('area ground', h.obj.kind, h.gcap.err); h.err = errorMessage(h.gcap.err); }
  },
  buildPass(h: EditorHandle) {
    const K = AK[h.obj.kind];
    h.group = new THREE.Group(); h.group.userData.h = h; this.root!.add(h.group);
    const saved = R; R = makeRng(hashStr(h.fid));
    const bt = new Batch();
    let o: EditorResolved | undefined;
    h.cap = capture(() => {
      o = this.resolve(h); h.o = o;
      B.reset(); B.to(bt); B.occ = 1; B.ground = -1; B.sway = 0; B.em = 0; B.ud = UD0;
      CTX.b = null; CTX.f = 0; CTX.grp = null; CTX.ug = false; CTX.zone = null;
      if (K.build) K.build(h, o);
      B.reset();
      if (K.after) K.after(h, o);
    });
    R = saved; B.reset(); B.to(null); B.ground = -1; CTX.b = null; CTX.f = 0; CTX.grp = null;
    h.err = h.cap.err ? errorMessage(h.cap.err) : null;
    if (h.cap.err) console.error('area build', h.obj.kind, h.cap.err);
    // what the builders made: merged geometry, building pieces, live flames, instanced plants
    if (bt.count) { const m = new THREE.Mesh(bt.toGeometry(), this.mat!); m.castShadow = m.receiveShadow = true; h.group!.add(m); }
    for (const g of h.cap!.fades) { g.build(h.group!); for (const m of g.extra) h.group!.add(m); }
    for (const f of h.cap!.kfires) { fireVisual(f, h.group!); if (f.e) h.cap!.emitters.push(f.e); if (f.src) h.cap!.fires.push(f.src); }
    flushPlants(h);
    for (const c of h.cap!.chars) if (c.root.parent !== h.group) h.group!.add(c.root);
    for (const an of h.cap!.animals) if (an.root.parent !== h.group) h.group!.add(an.root);
    // where it is, for picking, outlines and rebuilding
    const box = new THREE.Box3().setFromObject(h.group!);
    if (o) {
      const pr = K.pickR ? K.pickR(o.P) : K.r;
      h.anchor = { x: o.x, y: o.y, z: o.z, r: pr };
      let b: EditorBounds | null = boundsAround(o.x, o.z, pr + 0.5);
      if (o.pts) b = bUnion(b, boundsPts(o.pts, 1));
      if (!box.isEmpty()) b = bUnion(b, { x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z });
      h.bb = b;
    }
  },
  unbuild(h: EditorHandle) {
    if (h.cap) { release(h.cap); h.cap = null; }
    if (h.group) { disposeGroup(h.group); h.group = null; }
    h.building = null;
  },
  destroy(h: EditorHandle) {
    this.unbuild(h);
    if (h.gcap) { release(h.gcap); h.gcap = null; }
    for (const v of h.veg) vegShow(v, true);
    h.veg = []; h.pads = []; h.paths = [];
    h.dead = true;
  },
  // an edited fire starts from what the text says, not from what happened to it last
  forgetFires(h: EditorHandle) { if (!h.cap) return; for (const f of h.cap.kfires) delete G.fires[f.id]; },
  // folk inside a custom house belong to it (so they hide with its floors); wanderers get a round to walk
  settleFolk(a: EditorArea) {
    const blds = a.handles.filter((h) => h.building).map((h) => h.building!);
    for (const h of a.handles) {
      if (!h.cap) continue;
      for (const c of h.cap.chars as EditorNpcCharacter[]) {
        c.b = null; c.f = 0;
        for (const b of blds) if (b.zone && b.s.y !== undefined && pip(b.zone, c.x, c.z) && c.y > b.s.y - 0.5 && c.y < b.s.y + b.wallTop) { c.b = b; c.f = b.floorOf(c.y); break; }
        if (c.wander && !c.wp) {
          const pts: EditorPoint[] = [], r0 = makeRng(hashStr(c.id + ':w'));
          for (let k = 0; k < 30 && pts.length < 4; k++) { const ang = r0() * TAU, d = c.wander * (0.35 + r0() * 0.65), x = c.x + Math.cos(ang) * d, z = c.z + Math.sin(ang) * d; if (clearWalk(c.x, c.z, x, z, c.y)) pts.push([x, z]); }
          if (pts.length) { c.wp = []; for (const p of pts) c.wp.push([c.x, c.z], p); c.mode = 'patrol'; }
        }
      }
    }
  },
};
function clearWalk(x0: number, z0: number, x1: number, z1: number, y: number) {   // can someone walk straight from one point to the other?
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.4)), p = { x: 0, z: 0 };
  for (let i = 1; i <= n; i++) {
    const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n);
    p.x = x; p.z = z; pushOut(p, 0.34, y + 0.3, y + 1.5);
    if (Math.hypot(p.x - x, p.z - z) > 0.04) return false;
    const g = groundAt(x, z, y + 0.5);
    if (g.blocked || g.water || Math.abs(g.h - y) > 0.5) return false;
  }
  return true;
}
// a fresh area: a comment that explains the format, and a place to start
function areaTemplate(name: string, x: number, z: number) {
  return `${aheader({ name, x: Math.round(x), z: Math.round(z), r: 24, title: '' })}
# Each line is one thing: what it is, then where it goes and how it looks.
#   at 4, -2   means 4 m east and 2 m north of the middle (south is +).
#   rot 90     turns it: its front faces south at 0, east at 90.
# Pick things from the list on the left and click to place them,
# or type them here. Indented lines carry on the line above.
`;
}
const AREA_EXAMPLE = (x: number, z: number) => `${aheader({ name: 'Hollyhock Green', x: Math.round(x), z: Math.round(z), r: 26, title: 'a hamlet of your own' })}
# A small example to take apart. Try changing a number.
clear radius 18
house cottage "Rose Cottage" at -6, -4 rot 0 hearth lit
house timber "The Crooked Mug" at 9, -6 rot 0 size 10x7 inside tavern
well at 2, 3
path width 2.2 points -6,0 2,3 9,-2 16,6
npc "Old Tam" at 4, 5 rot 200 look farmer title "Retired ploughman"
  say "Fine evening for it."
  reply "Is it always this quiet?"
  say "Quiet? Wait till the geese start."
chickens at -9, 6 count 5 radius 3
fence color #9a7a52 points -13,3 -13,9 -5,9 -5,4
lamppost at 0, -1
lamppost at 12, 2
campfire "the green fire" at 4, 10 lit
bench at 4, 12 rot 180
tree oak at -16, -8 scale 1.2
tree birch at 18, -14
grove mixed at -2, -18 radius 7 count 6
wayfire "Hollyhock Green" at 14, 10 unlit
`;

export const API = {
  areas: AREAS,
  kinds: AK as Readonly<Record<string, EditorKind>>,
  aliases: AKA as Readonly<Record<string, string>>,
  categories: ACATS,
  parse: aparse,
  serialize: aserialize,
  header: aheader,
  props: aprops,
  example: AREA_EXAMPLE,
  template: areaTemplate,
  release,
  disposeGroup,
  tokenize: atokenize,
  formatNumber: fnum,
  colors: AC_NAMES,
  quote: fq,
} as const;
}
