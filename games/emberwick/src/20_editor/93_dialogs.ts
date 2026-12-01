// ---- export, import, help, confirm ---------------------------------------------------------------------------------------------
function edModal(title: string, html: string, wide?: boolean) {
  const m = $('edModal');
  m.querySelector('.ed-mtitle')!.textContent = title;
  const body = m.querySelector('.ed-mbody')!, inner = document.createElement('div');
  inner.innerHTML = html; body.replaceChildren(inner);
  m.querySelector('.ed-sheet')!.classList.toggle('wide', !!wide);
  m.hidden = false; EDIT.modal = true;
  return inner;
}
function edCloseModal() { const m = $('edModal'); if (m) m.hidden = true; EDIT.modal = false; }
function edAllText() { return AREAS.list.map((a) => a.text.replace(/\s*$/, '')).join('\n\n') + '\n'; }
function edExport() {
  const text = edAllText();
  const b = edModal('Export your areas', `<p class="ed-mnote">All ${AREAS.list.length} of your areas as text. Keep it somewhere safe, or give it to a friend to import.</p><textarea class="ed-mtext" readonly spellcheck="false"></textarea><div class="ed-btns"><button class="go" data-x="copy">Copy to clipboard</button><button class="btn" data-x="dl">Download .txt</button></div>`);
  const ta = b.querySelector<HTMLTextAreaElement>('textarea')!; ta.value = text;
  b.addEventListener('click', async (e) => {
    const target = e.target instanceof HTMLElement ? e.target : null;
    const x = target?.closest('[data-x]')?.getAttribute('data-x');
    if (x === 'copy') { ta.select(); let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch (er) { try { ok = document.execCommand('copy'); } catch (er2) { ok = false; } } if (target) target.textContent = ok ? 'Copied' : 'Select the text and copy it'; }
    if (x === 'dl') {
      const dl = await edDownloads();
      if (dl) {   // inside the claude.ai viewer: it asks the player, then saves
        try { await dl.save({ filename: 'emberwick-areas.txt', data: text }); dlBtn.textContent = 'Saved'; }
        catch (er: unknown) { const code = typeof er === 'object' && er !== null && 'code' in er ? er.code : undefined; if (code === 'declined') return; dlBtn.textContent = code === 'rate_limited' ? 'Try again in a moment' : 'Can’t save here — copy it instead'; }
        return;
      }
      if (dl === null || window.top !== window) return;
      const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); const l = document.createElement('a'); l.href = url; l.download = 'emberwick-areas.txt'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
  });
  const dlBtn = b.querySelector<HTMLElement>('[data-x="dl"]')!;
  edDownloads().then((dl) => { if (dl === null || (dl === undefined && window.top !== window)) dlBtn.hidden = true; });   // a framed page can't hand out files without the viewer's help; copying still works
}
// saving a file: the claude.ai viewer offers it through its downloads capability (null there = not possible in this view);
// a copy of the page opened on its own has no window.claude and just uses a download link (undefined)
function edDownloads() {
  if (!EDIT.dlP) {
    let p: Promise<EditorDownloads | null | undefined> = Promise.resolve(undefined);
    try { if (window.claude && typeof window.claude.use === 'function') p = (Promise.resolve(window.claude.use('downloads')) as Promise<EditorDownloads | null | undefined>).catch(() => null); } catch (er) { p = Promise.resolve(null); }
    EDIT.dlP = p;
  }
  return EDIT.dlP;
}
function edSplitAreas(text: string) {   // one chunk of text per area line
  const L = text.replace(/\r/g, '').split('\n'), out: string[] = []; let cur: string[] = [];
  for (const ln of L) { if (/^area\b/i.test(ln) && cur.some((x) => /^area\b/i.test(x))) { out.push(cur.join('\n')); cur = []; } cur.push(ln); }
  if (cur.join('').trim()) out.push(cur.join('\n'));
  return out.filter((t) => /^area\b/im.test(t));
}
function edImport() {
  const b = edModal('Import areas', `<p class="ed-mnote">Paste text from an export. Each <code>area</code> line starts a new area; they’re added alongside the ones you have.</p><textarea class="ed-mtext" spellcheck="false" placeholder='area "Somewhere" at 40, 60 radius 24&#10;house cottage at 0, 0'></textarea><div class="ed-btns"><button class="go" data-x="go">Add these areas</button><span class="ed-mmsg"></span></div>`);
  const ta = b.querySelector<HTMLTextAreaElement>('textarea')!; setTimeout(() => ta.focus(), 30);
  b.querySelector('[data-x="go"]')!.addEventListener('click', () => {
    const chunks = edSplitAreas(ta.value);
    if (!chunks.length) { b.querySelector('.ed-mmsg')!.textContent = 'There’s no line starting with “area” in that.'; return; }
    let last = null;
    for (let t of chunks) {
      const P = aparse(t); let nm = P.hdr ? P.hdr.name : 'Imported'; const base = nm; let k = 2;
      while (AREAS.list.some((a) => a.hdr && a.hdr.name === nm)) nm = `${base} (${k++})`;
      if (nm !== base) t = t.replace(/^area\s+("(?:[^"\\]|\\.)*"|\S+)/im, 'area ' + fq(nm));
      last = AREAS.add(t);
    }
    initGlows();
    edCloseModal();
    edSetArea(last);
    UI.toast('Imported', `${chunks.length} area${chunks.length > 1 ? 's' : ''} added.`, 'done', 3);
  });
}
function edConfirmDelete(a: EditorArea) {
  const b = edModal('Delete this area?', `<p class="ed-mnote">“${escH(a.hdr!.name)}” and everything in it (${a.objs.length} things) will be gone from your game. There’s no undo for this — export first if you might want it back.</p><div class="ed-btns"><button class="btn danger" data-x="del">Delete it</button><button class="btn" data-edclose>Keep it</button></div>`);
  b.querySelector('[data-x="del"]')!.addEventListener('click', () => { AREAS.remove(a); EDIT.hist.delete(a.id); edCloseModal(); edSetArea(AREAS.list[AREAS.list.length - 1] || null, { fly: false }); });
}
// under the text: what the thing on the caret's line can be told
function edKeySig(K: EditorKind) {
  return K.korder.map((k) => { const sp = K.keys[k]; if (k === 'at') return 'at x, z'; if (k === 'rot') return 'rot °'; if (k === 'y') return 'y lift';
    if (sp.t === 'enum') return sp.bare ? sp.opts!.join('|') : `${k} ${sp.opts!.join('|')}`; if (sp.t === 'script') return 'say "…" reply "…"';
    return `${k} ${sp.t === 'num' || sp.t === 'int' ? sp.min + '–' + sp.max : sp.t === 'size' ? 'WxD' : sp.t === 'color' ? '#hex' : sp.t === 'points' ? 'x,z x,z…' : '"…"'}`; }).join(' · ');
}
function edKeyHelp(kind?: string | null) {
  const ui = EDIT.ui; if (!ui || !ui.keys) return;
  let w = kind;
  if (!w) {
    const ta = ui.ta, L = ta.value.split('\n'); let li = ta.value.slice(0, ta.selectionStart).split('\n').length - 1;
    while (li > 0 && /^[ \t]/.test(L[li] || '')) li--;   // a carried-on line belongs to the one above
    w = (L[li] || '').trim().split(/\s+/)[0].toLowerCase();
  }
  const K = AK[w] || AK[AKA[w]];
  const html = w === 'area' ? '<b>area</b> "name" · at x, z · radius 4–120 · title "…"'
    : K ? `<b>${K.name}</b>${K.variants ? ' ' + K.variants.join('|') : ''}${K.named ? ' "name"' : ''} · ${escH(edKeySig(K))}`
      : 'Start a line with what it is: ' + ACATS.map((c: string) => valuesAny(AK).filter((k: EditorKind) => k.cat === c).slice(0, 3).map((k: EditorKind) => k.name).join(', ')).join(' · ') + '…';
  if (html !== EDIT.keyHtml) { EDIT.keyHtml = html; ui.keys.innerHTML = html; }
}
function edHelp() {
  const kinds = ACATS.map((cat: string) => `<h4>${cat}</h4>` + valuesAny(AK).filter((K: EditorKind) => K.cat === cat).map((K: EditorKind) => {
    const keys = K.korder.filter((k: string) => k !== 'at').map((k: string) => { const sp = K.keys[k]; if (k === 'rot') return '<code>rot 0–359</code>'; if (k === 'y') return '<code>y 0–12</code> (lift)'; return sp.t === 'enum' ? `<code>${sp.bare ? sp.opts!.join(' | ') : k + ' ' + sp.opts!.join('|')}</code>` : sp.t === 'script' ? '<code>say "…"</code> <code>reply "…"</code>' : `<code>${k}${sp.t === 'num' || sp.t === 'int' ? ' ' + sp.min + '–' + sp.max : sp.t === 'size' ? ' WxD' : sp.t === 'color' ? ' #hex' : sp.t === 'points' ? ' x,z x,z…' : sp.t === 'lines' ? ' "…"' : sp.t === 'text' ? ' "…"' : ''}</code>`; }).join(' ');
    return `<div class="ed-hk"><b>${K.name}${K.variants ? ' <i>' + K.variants.join(' | ') + '</i>' : ''}${K.named ? ' <i>"name"</i>' : ''}</b><span>${escH(K.desc)}</span><span class="ed-hkeys">${keys}</span></div>`;
  }).join('')).join('');
  edModal('How areas are written', `
    <div class="ed-help">
      <section>
        <p>Each area is a few lines of text. The first line names it and says where it is; every other line is one thing in it — <em>what</em> it is, then <em>where</em> and <em>how</em>.</p>
<pre class="ed-pre">area "Hollyhock Green" at 92, 40 radius 26 title "a hamlet"
house cottage "Rose Cottage" at 4, -6 rot 90 hearth lit
npc "Old Tam" at 2, -2 look farmer
  say "Fine evening for it."
  reply "Is it always this quiet?"
tree oak at -8, 10 scale 1.2
path width 2.4 points 0,0 10,4 20,4   # a comment</pre>
        <ul>
          <li><code>at 4, -6</code> — metres from the area’s middle: 4 east, 6 north. <b>South is +</b>, north is −.</li>
          <li><code>rot 90</code> — turns it. At 0 its front (a house’s door) faces south; 90 east; 180 north; 270 west.</li>
          <li>Indented lines carry on the line above: what people <code>say</code>, what signs read (<code>text</code>).</li>
          <li><code>#</code> starts a comment. Colours are <code>#rrggbb</code> or a name like <code>red</code>.</li>
          <li>Things can be named in quotes. Names of fires become their labels; a wayfire’s name shows on the travel map.</li>
        </ul>
        <h4>In the view</h4>
        <ul>
          <li>Click something on the left, then the ground. <kbd>R</kbd> turns it first. <kbd>Esc</kbd> stops.</li>
          <li>The dashed ring is the area’s edge. Put something just outside it and the ring grows to fit; inside another area’s ring, it joins that one instead.</li>
          <li>Paths, fences, walls, hedges and lanterns: click point by point, <kbd>Enter</kbd> to finish.</li>
          <li>Click to select, drag to move, <kbd>Del</kbd> to remove, <kbd>Ctrl</kbd>+<kbd>D</kbd> to copy, <kbd>Ctrl</kbd>+<kbd>Z</kbd> to undo.</li>
          <li>Drag empty ground to slide the view, right-drag to turn it, wheel to zoom. <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> and <kbd>Q</kbd> <kbd>E</kbd> work too; <kbd>T</kbd> looks straight down; <kbd>F</kbd> finds the selection.</li>
          <li><kbd>F2</kbd> opens and closes the editor. Everything saves in this browser as you go.</li>
        </ul>
      </section>
      <section class="ed-kinds"><h3>Everything you can place</h3>${kinds}</section>
    </div>`, true);
}
