// ---- the panels -------------------------------------------------------------------------------------------------------------------
function edInit() {
  if (EDIT.ui) return;
  edDownloads();
  const ov = EDIT.ov = new THREE.Group(); ov.name = 'editor-overlay';
  const mats: EditorMats = EDIT.mats = {
    ring: edMat(0xf0a541, 0.85), ringDim: edMat(0xb9ab8f, 0.35), sel: edMat(0xffd38a, 0.9, false), hover: edMat(0xf1e6cf, 0.45, false), draw: edMat(0xffd38a, 0.65, false),
    dot: edMat(0xffd38a, 0.95, false), mark: edMat(0xf1e6cf, 0.8, false), pin: edMat(0xf0a541, 0.9), pinGem: edMat(0xffd38a, 0.95), light: edMat(0xffe08a, 0.8, false), gloam: edMat(0x9a7ad8, 0.6), clear: edMat(0xf1e6cf, 0.45), water: edMat(0x6ab8ff, 0.6),
    ghost: worldMat({ transparent: true, opacity: 0.55, depthWrite: false }),
  };
  EDIT.dotGeo = new THREE.SphereGeometry(0.28, 12, 8);
  EDIT.markGeo = new THREE.OctahedronGeometry(0.32, 0);
  const ui = EDIT.ui = { bar: $('edBar'), pal: $('edPal'), insp: $('edInsp'), ta: $('edText') as HTMLTextAreaElement, hl: $('edHl'), gut: $('edGut'), errs: $('edErrs'), hint: $('edHint'), areaSel: $('edArea') as HTMLSelectElement, tip: $('edTip'), coord: $('edCoord'), keys: $('edKeys'), fab: $('edFab') };
  // palette
  const pal = $('edPalList');
  for (const cat of ACATS) {
    const sec = document.createElement('section'); sec.className = 'ed-cat';
    sec.innerHTML = `<h3>${cat}</h3>`;
    const grid = document.createElement('div'); grid.className = 'ed-grid';
    for (const K of valuesAny(AK)) {
      if (K.cat !== cat) continue;
      const b = document.createElement('button');
      b.className = 'ed-item'; b.dataset.kind = K.name; b.title = K.desc;
      b.innerHTML = `${edIcon(K.icon)}<span>${K.label}</span>`;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => { if (EDIT.tool && EDIT.tool.kind === K.name) edSetTool(null); else edSetTool({ kind: K.name, variant: K.variants ? (EDIT.lastVar?.[K.name] || K.def) : null }); b.blur(); if (EDIT.tool && matchMedia('(max-width: 900px)').matches) $('editor').classList.remove('pal-on'); });
      grid.appendChild(b);
    }
    sec.appendChild(grid); pal.appendChild(sec);
  }
  $('edSearch').addEventListener('input', (e) => {
    const q = (e.target as HTMLInputElement).value.trim().toLowerCase();
    for (const b of pal.querySelectorAll<HTMLElement>('.ed-item')) { const K = AK[b.dataset.kind!]; b.hidden = !!q && !(K.name.includes(q) || K.label.toLowerCase().includes(q) || K.desc.toLowerCase().includes(q) || (K.variants || []).some((v) => v.includes(q))); }
    for (const s of pal.querySelectorAll<HTMLElement>('.ed-cat')) s.hidden = ![...s.querySelectorAll('.ed-item')].some((b) => !(b as HTMLElement).hidden);
  });
  // top bar
  ui.areaSel.addEventListener('change', () => { const v = ui.areaSel.value; if (v === '+new') { ui.areaSel.value = EDIT.area?.id || ''; edNewArea(); } else if (v === '+example') { ui.areaSel.value = EDIT.area?.id || ''; edNewArea('example'); } else edSetArea(AREAS.byId(v)); ui.areaSel.blur(); });
  $('edUndo').addEventListener('click', () => edUndo(-1)); $('edRedo').addEventListener('click', () => edUndo(1));
  $('edSnap').addEventListener('change', (e) => { EDIT.snap = +(e.target as HTMLSelectElement).value; (e.target as HTMLElement).blur(); });
  for (const b of qsaAll('[data-edtime]')) b.addEventListener('click', () => { TIME.h = Number(b.dataset.edtime); edBarState(); b.blur(); });
  $('edView').addEventListener('click', (e) => { edToggleView(); (e.currentTarget as HTMLElement).blur(); });
  $('edExport').addEventListener('click', () => edExport()); $('edImport').addEventListener('click', () => edImport()); $('edHelp').addEventListener('click', () => edHelp());
  $('edWalk').addEventListener('click', () => editClose({ walkHere: true })); $('edDone').addEventListener('click', () => editClose());
  $('edModal').addEventListener('click', (e) => { if (e.target instanceof Element && (e.target.id === 'edModal' || e.target.closest('[data-edclose]'))) edCloseModal(); });
  // the text
  const ta = ui.ta;
  ta.addEventListener('input', () => { edHighlight(); clearTimeout(EDIT.textT ?? undefined); EDIT.textT = setTimeout(edApplyText, 450); });
  ta.addEventListener('scroll', () => { ui.hl.scrollTop = ta.scrollTop; ui.hl.scrollLeft = ta.scrollLeft; ui.gut.scrollTop = ta.scrollTop; });
  ta.addEventListener('focus', () => { EDIT.typing = true; EDIT.keys.clear(); });
  ta.addEventListener('blur', () => { EDIT.typing = false; edFlushText(); });
  const caret = () => setTimeout(() => {   // the object under the caret is the one selected
    edKeyHelp();
    if (!EDIT.area) return;
    const line = ta.value.slice(0, ta.selectionStart).split('\n').length - 1;
    const i = EDIT.area.objs.findIndex((o) => line >= o.line0 && line <= o.line1);
    if (i !== EDIT.sel && ta.value === EDIT.area.text) { EDIT.sel = i; edRenderInspector(); edCodeMarks(); edRebuildOv(); }
  }, 0);
  ta.addEventListener('click', caret); ta.addEventListener('keyup', (e) => { if (/Arrow|Page|Home|End/.test(e.key)) caret(); else edKeyHelp(); });
  ta.addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); document.execCommand?.('insertText', false, '  ') || ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); } });
  ui.errs.addEventListener('click', (e) => { const li = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-line]') : null; if (li) edGotoLine(Number(li.dataset.line)); });
  // on a phone the list and the side panel each take most of the screen, so only one is out at a time
  const narrow = () => matchMedia('(max-width: 560px)').matches;
  $('edCollapse').addEventListener('click', () => { const ed = $('editor'); ed.classList.toggle('side-off'); if (!ed.classList.contains('side-off') && narrow()) ed.classList.remove('pal-on'); });
  ui.fab.addEventListener('click', (e) => {   // the buttons a finger needs where a keyboard would do
    const b = e.target instanceof Element ? e.target.closest('button') : null; if (!b || b.disabled) return;
    const f = b.dataset.f, T = EDIT.tool;
    if (f === 'back' && T && T.pts.length) { T.pts.pop(); edRebuildOv(); edHint(); }
    if (f === 'finish') edFinishLine();
    if (f === 'stop') edSetTool(null);
    if (f === 'turn') edRotateSel(45);
    if (f === 'dup') edDuplicate();
    if (f === 'del') edDeleteSel();
    if (f === 'more') { $('editor').classList.remove('side-off'); if (narrow()) $('editor').classList.remove('pal-on'); }
    b.blur();
  });
  $('edPalToggle').addEventListener('click', () => { const ed = $('editor'); ed.classList.toggle('pal-on'); if (ed.classList.contains('pal-on') && narrow()) ed.classList.add('side-off'); });
}
function edToggleView() { const C = EDIT.cam; EDIT.view = EDIT.view === 'top' ? 'angled' : 'top'; C.pitchT = EDIT.view === 'top' ? 1.5 : 0.95; edBarState(); }
function edRefreshAll(o: EditorOpts = {}) {
  const ui = EDIT.ui; if (!ui) return;
  const ae = document.activeElement, typingInsp = ae && ae.tagName === 'INPUT' && ui.insp.contains(ae);
  edAreaSelect(); edBarState(); if (!typingInsp) edRenderInspector();
  if (!o.keepText) edSetTextarea();
  edCodeMarks(); edRebuildOv(); edHint();
}
function edAreaSelect() {
  const ui = EDIT.ui; if (!ui) return;
  const s = ui.areaSel;
  s.innerHTML = (AREAS.list.length ? (EDIT.area ? '' : '<option value="">Go to a place…</option>') : '<option value="">No places yet</option>') + AREAS.list.map((a) => `<option value="${a.id}">${escH(a.hdr ? a.hdr.name : a.id)}</option>`).join('') + '<option value="+new">＋ New empty area here</option><option value="+example">＋ Example hamlet here</option>';
  s.value = EDIT.area ? EDIT.area.id : '';
}
function edBarState() {
  const a = EDIT.area, H = a && edHist(a);
  ($('edUndo') as HTMLButtonElement).disabled = !H || H.i <= 0; ($('edRedo') as HTMLButtonElement).disabled = !H || H.i >= H.stack.length - 1;
  for (const b of qsaAll('[data-edtime]')) b.setAttribute('aria-pressed', String(Math.abs(TIME.h - Number(b.dataset.edtime)) < 0.3));
  $('edView').setAttribute('aria-pressed', String(EDIT.view === 'top'));
  $('edWalk').hidden = !G.started;
  $('edDone').textContent = EDIT.fromTitle ? 'Back to title' : 'Done';
}
const edTouchUI = () => matchMedia('(pointer: coarse)').matches || innerWidth <= 900;
function edFab() {
  const ui = EDIT.ui; if (!ui) return;
  const box = ui.fab, T = EDIT.tool, sel = EDIT.area && EDIT.sel >= 0;
  let html = '';
  if (edTouchUI()) {
    if (T && T.multi) html = `<button class="btn" data-f="back"${T.pts.length ? '' : ' disabled'}>Back</button><button class="btn" data-f="finish"${T.pts.length >= 2 ? '' : ' disabled'}>Finish</button><button class="btn" data-f="stop">Cancel</button>`;
    else if (T) html = '<button class="btn" data-f="stop">Stop placing</button>';
    else if (sel) html = `${AK[EDIT.area!.objs[EDIT.sel].kind].rot ? '<button class="btn" data-f="turn">Turn</button>' : ''}<button class="btn" data-f="dup">Copy</button><button class="btn danger" data-f="del">Remove</button><button class="btn" data-f="more">Details</button>`;
  }
  if (html !== EDIT.fabHtml) { EDIT.fabHtml = html; box.innerHTML = html; box.hidden = !html; }
}
function edHint() {
  const ui = EDIT.ui; if (!ui) return;
  edFab();
  const T = EDIT.tool, a = EDIT.area;
  let s;
  if (edTouchUI() && matchMedia('(pointer: coarse)').matches) {   // no keys on a phone: say what the fingers do
    if (T && T.multi) s = T.pts.length ? `${T.pts.length} point${T.pts.length > 1 ? 's' : ''} · tap for more, then Finish` : `Tap along the ground to lay out the ${AK[T.kind].label.toLowerCase()}`;
    else if (T) s = `Tap the ground to place ${T.variant ? T.variant + ' ' : ''}${AK[T.kind].label.toLowerCase()}`;
    else if (!a) s = 'Tap ＋ to pick something, then tap the ground';
    else s = EDIT.sel >= 0 ? 'Drag it to move it' : 'Tap a thing to select it · drag to look around · pinch to zoom';
    ui.hint.innerHTML = s; return;
  }
  if (T && T.multi) s = T.pts.length ? `${T.pts.length} point${T.pts.length > 1 ? 's' : ''} · click for more · <kbd>Enter</kbd> finishes · <kbd>Backspace</kbd> takes one back` : `Click along the ground to lay out the ${AK[T.kind].label.toLowerCase()}, point by point`;
  else if (T) s = `Click to place ${T.variant ? T.variant + ' ' : ''}${AK[T.kind].label.toLowerCase()} · <kbd>R</kbd> turns it${T.rot ? ' (' + T.rot + '°)' : ''} · <kbd>Esc</kbd> stops`;
  else if (!a) s = 'Pick something on the left and click the ground — a new area starts where you place it';
  else s = EDIT.sel >= 0 ? 'Drag to move · <kbd>R</kbd> turn · <kbd>Del</kbd> remove · <kbd>Ctrl</kbd>+<kbd>D</kbd> copy · <kbd>Esc</kbd> deselect' : 'Click a thing to select it · drag the ground to look around · right-drag to turn';
  ui.hint.innerHTML = s;
}
function edHoverTip(h: EditorHandle | null) {
  const ui = EDIT.ui; if (!ui) return;
  const tip = ui.tip;
  if (!h) { tip.hidden = true; return; }
  const K = AK[h.obj.kind];
  tip.innerHTML = `<b>${escH(h.obj.name || K.label)}</b><span>${escH(K.variants ? h.obj.variant : K.label.toLowerCase())}${h.area !== EDIT.area ? ' · ' + escH(h.area.hdr!.name) : ''}</span>${h.err ? `<em>${escH(h.err)}</em>` : ''}`;
  tip.hidden = false;
  tip.style.left = Math.min(innerWidth - 220, EDIT.mx + 16) + 'px'; tip.style.top = (EDIT.my + 14) + 'px';
}

// ---- the inspector -------------------------------------------------------------------------------------------------------------
