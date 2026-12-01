function edRenderInspector() {
  const ui = EDIT.ui; if (!ui) return;
  const box = ui.insp, a = EDIT.area;
  box.innerHTML = '';
  if (EDIT.tool) return edToolInspector(box);
  if (!a) {
    box.innerHTML = AREAS.list.length
      ? `<div class="ed-empty"><p>None of your places is here.</p><p>Choose one from the list at the top to go to it, or pick something on the left and click the ground to start a new place right here. There’s also <button class="btn" id="edEx">an example hamlet</button> to take apart.</p></div>`
      : `<div class="ed-empty"><p>You haven’t made any places yet.</p><p>Choose something from the list on the left and click the ground: a new place begins wherever you put it. Or start from <button class="btn" id="edEx">an example hamlet</button>.</p></div>`;
    $('edEx').addEventListener('click', () => edNewArea('example'));
    return;
  }
  const o = a.objs[EDIT.sel];
  if (!o) return edAreaInspector(box, a);
  const K = AK[o.kind], h = a.handles.find((x) => x.obj === o);
  const head = document.createElement('div'); head.className = 'ed-ihead';
  head.innerHTML = `<span class="ed-iicon">${edIcon(K.icon)}</span><div><div class="ed-ikind">${escH(K.label)}</div><div class="ed-idesc">${escH(K.desc)}</div></div>`;
  box.appendChild(head);
  if (h && h.err) { const e = document.createElement('div'); e.className = 'ed-ierr'; e.textContent = 'It couldn’t be built: ' + h.err; box.appendChild(e); }
  const f = document.createElement('div'); f.className = 'ed-fields'; box.appendChild(f);
  const set = (fn: (c: EditorDraft) => void, delay?: number) => { const c = edObjCopy(EDIT.sel); fn(c); clearTimeout(EDIT.inspT); const go = () => edReplaceObj(EDIT.area!.objs.indexOf(o) >= 0 ? EDIT.area!.objs.indexOf(o) : EDIT.sel, c); if (delay) EDIT.inspT = setTimeout(go, delay); else go(); };
  if (K.variants) f.appendChild(edField('kind', edChoice(K.variants, o.variant || K.def, (v) => { (EDIT.lastVar ||= {})[K.name] = v; set((c) => { c.variant = v; if (K.name === 'house') { delete c.p.size; delete c.p.roof; delete c.p.wall; delete c.p.roofcolor; delete c.p.door; } }); })));
  if (K.named) f.appendChild(edField('name', edInput('text', o.name, (v) => set((c) => { c.name = v.trim(); }, 500), { placeholder: K.name === 'npc' ? 'Stranger' : 'no name' })));
  if (!K.multi) {
    const at = o.p.at || [0, 0], row = document.createElement('div'); row.className = 'ed-row2';
    row.appendChild(edNum(at[0], -400, 400, EDIT.snap || 0.1, (v) => set((c) => { c.p.at = [v, c.p.at![1]]; }, 300), 'east'));
    row.appendChild(edNum(at[1], -400, 400, EDIT.snap || 0.1, (v) => set((c) => { c.p.at = [c.p.at![0], v]; }, 300), 'south'));
    f.appendChild(edField('at', row));
  }
  if (K.rot) f.appendChild(edField('rot', edRot((o.p.rot as number | undefined) || 0, (v) => set((c) => { if (v) c.p.rot = v; else delete c.p.rot; }, 120))));
  if (K.scale) f.appendChild(edField('scale', edSlider(o.p.scale ?? (K.scale.def as number), K.scale, (v) => set((c) => { c.p.scale = v; }, 250))));
  if (K.lift) f.appendChild(edField('lift', edSlider((o.p.y as number | undefined) ?? 0, K.keys.y, (v) => set((c) => { if (v) c.p.y = v; else delete c.p.y; }, 250))));
  const P = aprops(o);
  for (const [k, sp] of entriesOf(K.props)) {
    const lab = sp.label || k;
    if (k === 'roam' && P.mode !== 'wander') continue;
    if (k === 'route' && P.mode !== 'patrol') continue;
    const cur = P[k];
    let ctl = null;
    if (sp.t === 'num' || sp.t === 'int') ctl = edSlider(cur as number, sp, (v) => set((c) => { c.p[k] = v; }, 250));
    else if (sp.t === 'enum') ctl = edChoice(sp.opts!, cur as string, (v) => set((c) => { c.p[k] = v; }));
    else if (sp.t === 'color') ctl = edColor(cur as string | null, sp.none, (v) => set((c) => { if (v === null) delete c.p[k]; else c.p[k] = v; }, 200));
    else if (sp.t === 'text') ctl = edInput('text', String(cur || ''), (v) => set((c) => { if (v.trim()) c.p[k] = v; else delete c.p[k]; }, 500));
    else if (sp.t === 'size') { const size = cur as EditorPoint, min = sp.min as EditorPoint, max = sp.max as EditorPoint; ctl = document.createElement('div'); ctl.className = 'ed-row2'; ctl.appendChild(edNum(size[0], min[0], max[0], 0.5, (v) => set((c) => { const old = c.p[k] as EditorPoint | undefined; c.p[k] = [v, (old || size)[1]]; }, 300), 'wide')); ctl.appendChild(edNum(size[1], min[1], max[1], 0.5, (v) => set((c) => { const old = c.p[k] as EditorPoint | undefined; c.p[k] = [(old || size)[0], v]; }, 300), 'deep')); }
    else if (sp.t === 'lines') ctl = edLinesCtl(((o.p[k] as string[] | undefined) || []).map((s: string): EditorLine => [null, s]), false, (L) => set((c) => { if (L.length) c.p[k] = L.map((x) => x[1]); else delete c.p[k]; }, 500));
    else if (sp.t === 'script') ctl = edLinesCtl((o.p[k] as EditorLine[] | undefined) || [], true, (L) => set((c) => { if (L.length) c.p[k] = L; else delete c.p[k]; }, 500));
    else if (sp.t === 'points') { const points = (o.p[k] as EditorPoint[] | undefined) || []; ctl = document.createElement('div'); ctl.className = 'ed-note'; ctl.textContent = points.length ? `${points.length} points` : 'none yet — write them in the text: route 0,0 6,0 6,6'; }
    if (ctl) f.appendChild(edField(lab, ctl, sp.t === 'lines' || sp.t === 'script'));
  }
  if (K.multi) {
    const n = (o.p.points || []).length, note = document.createElement('div'); note.className = 'ed-note';
    note.innerHTML = `${n} points. Drag the dots in the view to bend it.`;
    const add = document.createElement('button'); add.className = 'btn'; add.textContent = 'Add a point'; add.addEventListener('click', () => set((c) => { const points = c.p.points; if (!points?.length) return; const last = points[points.length - 1], prev = points[points.length - 2] || [last[0] - 3, last[1]]; points.push([edSnap(last[0] + (last[0] - prev[0])), edSnap(last[1] + (last[1] - prev[1]))]); }));
    const rem = document.createElement('button'); rem.className = 'btn'; rem.textContent = 'Remove last'; rem.disabled = n <= 2; rem.addEventListener('click', () => set((c) => { c.p.points?.pop(); }));
    const row = document.createElement('div'); row.className = 'ed-btns'; row.append(add, rem); note.appendChild(row);
    f.appendChild(edField('points', note));
  }
  const btns = document.createElement('div'); btns.className = 'ed-btns ed-foot';
  btns.innerHTML = `<button class="btn" data-a="dup" title="Ctrl+D">Duplicate</button><button class="btn" data-a="focus" title="F">Look at it</button><button class="btn danger" data-a="del" title="Delete">Remove</button>`;
  btns.addEventListener('click', (e) => { const b = e.target instanceof Element ? e.target.closest('button') : null; if (!b) return; if (b.dataset.a === 'dup') edDuplicate(); if (b.dataset.a === 'del') edDeleteSel(); if (b.dataset.a === 'focus') { const hh = edSelHandle(); if (hh && hh.anchor) edFly(hh.anchor.x, hh.anchor.z, Math.max(14, hh.anchor.r * 4)); } });
  box.appendChild(btns);
}
function edToolInspector(box: HTMLElement) {
  const T = EDIT.tool!, K = AK[T.kind];
  const head = document.createElement('div'); head.className = 'ed-ihead';
  head.innerHTML = `<span class="ed-iicon">${edIcon(K.icon)}</span><div><div class="ed-ikind">${escH(K.label)}</div><div class="ed-idesc">${escH(K.desc)}</div></div>`;
  box.appendChild(head);
  const f = document.createElement('div'); f.className = 'ed-fields'; box.appendChild(f);
  if (K.variants) f.appendChild(edField('kind', edChoice(K.variants, T.variant || K.def, (v) => { T.variant = v; (EDIT.lastVar ||= {})[K.name] = v; edRollLooks(T); edGhostClear(); edHint(); })));
  if (K.rot && !K.multi) f.appendChild(edField('turn', edRot(T.rot || 0, (v) => { T.rot = v; edGhostClear(); edHint(); })));
  const n = document.createElement('p'); n.className = 'ed-note';
  n.innerHTML = K.multi ? 'Click along the ground to set its points, then press <kbd>Enter</kbd> (or double-click). <kbd>Backspace</kbd> takes back the last point.'
    : K.sticky ? 'Click the ground as many times as you like' + (K.plant ? ' — each comes out with its own shape and turn, unless you set one here' : '') + '. <kbd>Esc</kbd> or right-click when you’re done.' : 'Click the ground to place it. You can change everything about it afterwards.';
  f.appendChild(n);
  const b = document.createElement('div'); b.className = 'ed-btns ed-foot';
  const stop = document.createElement('button'); stop.className = 'btn'; stop.textContent = K.multi && T.pts.length >= 2 ? 'Finish' : 'Stop placing';
  stop.addEventListener('click', () => { if (K.multi && T.pts.length >= 2) edFinishLine(); else edSetTool(null); });
  b.appendChild(stop); box.appendChild(b);
}
function edCount(kind: string, n: number) {   // "2 houses", "a clearing", "chickens ×2"
  const l = AK[kind].label.toLowerCase();
  if (kind === 'clear') return n > 1 ? n + ' clearings' : 'a clearing';
  if (kind === 'flatten') return n > 1 ? n + ' levelled patches' : 'a levelled patch';
  if (kind === 'npc') return n > 1 ? n + ' people' : '1 person';
  if (/s$/.test(l) || kind === 'sheep') return n > 1 ? `${l} ×${n}` : l;   // already a crowd: reeds, chickens, candles…
  return n > 1 ? n + ' ' + l + (/(ch|sh|x)$/.test(l) ? 'es' : 's') : '1 ' + l;
}
function edAreaInspector(box: HTMLElement, a: EditorArea) {
  const hd = a.hdr!;
  const head = document.createElement('div'); head.className = 'ed-ihead';
  const counts: Record<string, number> = {}; for (const o of a.objs) counts[o.kind] = (counts[o.kind] || 0) + 1;
  head.innerHTML = `<span class="ed-iicon">${edIcon('area')}</span><div><div class="ed-ikind">${escH(hd.name)}</div><div class="ed-idesc">${a.objs.length ? a.objs.length + (a.objs.length > 1 ? ' things · ' : ' thing · ') + entriesOf(counts).slice(0, 4).map(([k, n]) => edCount(k, n)).join(', ') + (Object.keys(counts).length > 4 ? '…' : '') : 'Nothing here yet. Pick something on the left.'}</div></div>`;
  box.appendChild(head);
  const f = document.createElement('div'); f.className = 'ed-fields'; box.appendChild(f);
  const setH = (fn: (h: EditorHeader) => void, delay: number) => { clearTimeout(EDIT.inspT); const go = () => { const h2 = { ...a.hdr! }; fn(h2); const L = edLines(a); if (a.hdr!.line !== undefined && /^\s*area\b/i.test(L[a.hdr!.line] || '')) L[a.hdr!.line] = aheader(h2); else L.unshift(aheader(h2)); edCommit(L.join('\n'), { sel: -1 }); }; if (delay) EDIT.inspT = setTimeout(go, delay); else go(); };
  f.appendChild(edField('area name', edInput('text', hd.name, (v) => setH((h) => { h.name = v.trim() || 'Unnamed place'; }, 600))));
  f.appendChild(edField('subtitle', edInput('text', hd.title, (v) => setH((h) => { h.title = v.trim(); }, 600), { placeholder: 'shown under the name as you arrive' })));
  f.appendChild(edField('radius', edSlider(hd.r, { min: 4, max: 120, step: 1, t: 'num', unit: ' m' }, (v) => setH((h) => { h.r = v; }, 250))));
  const row = document.createElement('div'); row.className = 'ed-row2';
  row.appendChild(edNum(hd.x, -200, 200, 1, (v) => setH((h) => { h.x = v; }, 500), 'east')); row.appendChild(edNum(hd.z, -200, 200, 1, (v) => setH((h) => { h.z = v; }, 500), 'south'));
  f.appendChild(edField('centre', row));
  const note = document.createElement('p'); note.className = 'ed-note'; note.innerHTML = 'Drag the gold pin in the middle to move the whole area. Things keep their places relative to it.';
  f.appendChild(note);
  const btns = document.createElement('div'); btns.className = 'ed-btns ed-foot';
  btns.innerHTML = `<button class="btn" data-a="go">Look at the middle</button><button class="btn danger" data-a="del">Delete this area…</button>`;
  btns.addEventListener('click', (e) => { const b = e.target instanceof Element ? e.target.closest('button') : null; if (!b) return; if (b.dataset.a === 'go') edFly(hd.x, hd.z, Math.max(30, hd.r * 1.6)); if (b.dataset.a === 'del') edConfirmDelete(a); });
  box.appendChild(btns);
}
function edField(label: string, ctl: Node, wide?: boolean) { const d = document.createElement('div'); d.className = 'ed-field' + (wide ? ' wide' : ''); const l = document.createElement('label'); l.textContent = label; d.append(l, ctl); return d; }
function edInput(type: string, val: string | null | undefined, on: (v: string) => void, o: EditorOpts = {}) { const i = document.createElement('input'); i.type = type; i.value = val ?? ''; i.spellcheck = false; if (o.placeholder) i.placeholder = o.placeholder; i.addEventListener('input', () => on(i.value)); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); }); return i; }
function edNum(val: number, min: number, max: number, step: number, on: (v: number) => void, unit: string) {
  const w = document.createElement('div'); w.className = 'ed-num';
  const i = document.createElement('input'); i.type = 'number'; i.value = fnum(val); i.min = String(min); i.max = String(max); i.step = String(step);
  i.addEventListener('input', () => { const v = parseFloat(i.value); if (!isNaN(v)) on(clamp(v, min, max)); });
  i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); });
  w.appendChild(i); if (unit) { const u = document.createElement('span'); u.textContent = unit; w.appendChild(u); }
  return w;
}
interface EditorSliderSpec { min?: number | EditorPoint; max?: number | EditorPoint; step?: number | EditorPoint; t?: string; unit?: string }
function edSlider(val: number, sp: EditorSliderSpec, on: (v: number) => void) {
  const w = document.createElement('div'); w.className = 'ed-slider';
  const r = document.createElement('input'); r.type = 'range'; r.min = String(sp.min); r.max = String(sp.max); r.step = String(sp.step || (sp.t === 'int' ? 1 : 0.1)); r.value = String(val);
  const n = document.createElement('input'); n.type = 'number'; n.min = r.min; n.max = r.max; n.step = r.step; n.value = fnum(val);
  r.addEventListener('input', () => { n.value = r.value; on(+r.value); });
  n.addEventListener('input', () => { const v = parseFloat(n.value); if (!isNaN(v)) { r.value = String(v); on(clamp(v, sp.min as number, sp.max as number)); } });
  n.addEventListener('keydown', (e) => { if (e.key === 'Enter') n.blur(); });
  w.append(r, n);
  return w;
}
function edRot(val: number, on: (v: number) => void) {
  const w = document.createElement('div'); w.className = 'ed-rot';
  const dial = document.createElement('div'); dial.className = 'ed-dial'; dial.title = 'Drag to turn';
  dial.innerHTML = '<span class="n">N</span><span class="e">E</span><span class="s">S</span><span class="w">W</span><i></i>';
  const needle = dial.querySelector('i')!;
  // on the map north is up: rot 0 faces south (down), 90 east (right)
  const show = (v: number) => { needle.style.transform = `rotate(${-v}deg)`; };
  const n = document.createElement('input'); n.type = 'number'; n.min = '0'; n.max = '359'; n.step = '15'; n.value = String(Math.round(val));
  const setv = (v: number) => { v = ((Math.round(v) % 360) + 360) % 360; n.value = String(v); show(v); on(v); };
  show(val);
  const fromEv = (e: PointerEvent) => { const r = dial.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); let deg = Math.atan2(dx, dy) * 180 / Math.PI; deg = (deg + 360) % 360; if (!e.shiftKey) deg = Math.round(deg / 15) * 15; setv(deg); };
  dial.addEventListener('pointerdown', (e) => { dial.setPointerCapture(e.pointerId); fromEv(e); dial.onpointermove = fromEv; });
  dial.addEventListener('pointerup', () => { dial.onpointermove = null; });
  n.addEventListener('input', () => { const v = parseFloat(n.value); if (!isNaN(v)) setv(v); });
  const l = document.createElement('button'); l.className = 'btn'; l.textContent = '↺'; l.title = 'Turn left 15° (Shift+R)'; l.addEventListener('click', () => setv(+n.value - 15));
  const r = document.createElement('button'); r.className = 'btn'; r.textContent = '↻'; r.title = 'Turn right 15° (R)'; r.addEventListener('click', () => setv(+n.value + 15));
  w.append(dial, l, n, r);
  return w;
}
function edChoice(opts: string[], cur: string | null, on: (v: string) => void) {
  if (opts.length <= 4 && opts.join('').length <= 24) {
    const w = document.createElement('div'); w.className = 'ed-seg';
    for (const v of opts) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = v; b.setAttribute('aria-pressed', String(v === cur)); b.addEventListener('click', () => { for (const x of w.children) x.setAttribute('aria-pressed', String(x === b)); on(v); }); w.appendChild(b); }
    return w;
  }
  const s = document.createElement('select'); s.innerHTML = opts.map((v) => `<option${v === cur ? ' selected' : ''}>${v}</option>`).join('');
  s.addEventListener('change', () => { on(s.value); s.blur(); });
  return s;
}
function edColor(cur: string | null | undefined, none: unknown, on: (v: string | null) => void) {
  const w = document.createElement('div'); w.className = 'ed-color';
  const c = document.createElement('input'); c.type = 'color'; c.value = cur || '#8a6a48';
  const t = document.createElement('input'); t.type = 'text'; t.value = cur || ''; t.placeholder = none ? 'none' : ''; t.maxLength = 7; t.spellcheck = false;
  c.addEventListener('input', () => { t.value = c.value; on(c.value); });
  t.addEventListener('input', () => { const v = t.value.trim(); if (/^#[0-9a-f]{6}$/i.test(v)) { c.value = v; on(v.toLowerCase()); } else if (!v && none) on(null); });
  w.append(c, t);
  if (none) { const x = document.createElement('button'); x.className = 'btn'; x.textContent = 'none'; x.addEventListener('click', () => { t.value = ''; on(null); }); w.appendChild(x); }
  return w;
}
type EditorLine = [string | null, string];
function edLinesCtl(list: EditorLine[], script: boolean, on: (L: EditorLine[]) => void) {
  const w = document.createElement('div'); w.className = 'ed-lines';
  const L: EditorLine[] = list.map((x) => [x[0], x[1]]);
  const draw = () => {
    w.innerHTML = '';
    L.forEach((it, i) => {
      const row = document.createElement('div'); row.className = 'ed-line';
      if (script) { const who = document.createElement('button'); who.className = 'btn who'; who.textContent = it[0] === 'reply' ? 'you' : 'they'; who.title = 'Who says it'; who.addEventListener('click', () => { it[0] = it[0] === 'reply' ? 'say' : 'reply'; who.textContent = it[0] === 'reply' ? 'you' : 'they'; on(L); }); row.appendChild(who); }
      const inp = document.createElement('input'); inp.type = 'text'; inp.value = it[1]; inp.addEventListener('input', () => { it[1] = inp.value; on(L.filter((x) => x[1].trim())); });
      const x = document.createElement('button'); x.className = 'btn'; x.textContent = '✕'; x.title = 'Remove'; x.addEventListener('click', () => { L.splice(i, 1); on(L); draw(); });
      row.append(inp, x); w.appendChild(row);
    });
    const add = document.createElement('button'); add.className = 'btn ed-add'; add.textContent = script ? '＋ Add a line' : '＋ Add a line';
    add.addEventListener('click', () => { L.push([script ? (L.length && L[L.length - 1][0] === 'say' ? 'reply' : 'say') : null, '']); draw(); w.querySelectorAll('input')[L.length - 1]?.focus(); });
    w.appendChild(add);
  };
  draw();
  return w;
}
