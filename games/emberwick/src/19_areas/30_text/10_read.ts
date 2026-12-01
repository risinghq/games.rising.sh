// ---- reading the text -----------------------------------------------------------------------------------------------------
const AQ_OPEN = '"“”„', AQ_CLOSE = '"“”';
function atokenize(line: string): EditorLineTokens {
  const toks: EditorToken[] = []; let i = 0, comment: EditorLineTokens['comment'] = null, err: EditorLineTokens['err'] = null; const n = line.length;
  while (i < n) {
    const ch = line[i];
    if (ch === ' ' || ch === '\t' || ch === ',' || ch === '\r') { i++; continue; }
    if (ch === '#') {
      const m = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![^\s,])/.exec(line.slice(i));
      if (m) { const hx = m[1].length === 3 ? m[1].split('').map((c: string) => c + c).join('') : m[1]; toks.push({ t: 'col', v: '#' + hx.toLowerCase(), c0: i, c1: i + m[0].length }); i += m[0].length; continue; }
      comment = { c0: i, text: line.slice(i) }; break;
    }
    if (AQ_OPEN.includes(ch)) {
      let j = i + 1, s = '';
      while (j < n && !AQ_CLOSE.includes(line[j])) { if (line[j] === '\\' && j + 1 < n) { s += line[j + 1]; j += 2; } else s += line[j++]; }
      if (j >= n) { err = { c0: i, c1: n, msg: 'This text needs a closing quote mark.' }; toks.push({ t: 'str', v: s, c0: i, c1: n }); break; }
      toks.push({ t: 'str', v: s, c0: i, c1: j + 1 }); i = j + 1; continue;
    }
    let j = i; while (j < n && !' \t,#\r'.includes(line[j]) && !AQ_OPEN.includes(line[j])) j++;
    const w = line.slice(i, j);
    if (/^[-+]?(\d+\.?\d*|\.\d+)$/.test(w)) toks.push({ t: 'num', v: parseFloat(w), c0: i, c1: j });
    else toks.push({ t: 'word', v: w.toLowerCase(), raw: w, c0: i, c1: j });
    i = j;
  }
  return { toks, comment, err };
}
function lev(a: string, b: string) {
  const m = a.length, n = b.length; if (Math.abs(m - n) > 3) return 9;
  let p = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[n];
}
function suggest(w: string, list: readonly string[]) {
  let best = null, bd = w.length < 4 ? 1 : 2;
  for (const c of list) { const d = c.startsWith(w) && w.length >= 3 ? 0.5 : lev(w, c); if (d <= bd) { bd = d; best = c; } }
  return best ? ` Did you mean “${best}”?` : '';
}
function readValue(o: EditorObject, K: EditorKind, key: string, sp: EditorPropSpec, toks: EditorToken[], i: number, li: number, E: EditorParseError, kt: EditorToken): number {
  const need = (msg: string) => { E(li, kt.c0, kt.c1, msg); return i; };
  const num = (j: number): number | null => toks[j] && toks[j].t === 'num' ? toks[j].v : null;
  const clampN = (v: number, j: number) => {
    const lo = sp.min as number, hi = sp.max as number;
    if (sp.min !== undefined && (v < lo || v > hi)) { E(li, toks[j].c0, toks[j].c1, `${key} goes from ${lo} to ${hi}.`, true); v = clamp(v, lo, hi); }
    return sp.t === 'int' ? Math.round(v) : v;
  };
  switch (sp.t) {
    case 'xy': { const a = num(i), b = num(i + 1); if (a === null || b === null) { need(`${key} needs two numbers: east and south, like ${key} 4, -2`); return a === null ? i : i + 1; } o.p[key] = [a, b]; return i + 2; }
    case 'num': case 'int': { const a = num(i); if (a === null) return need(`${key} needs a number.`); o.p[key] = key === 'rot' ? ((a % 360) + 360) % 360 : clampN(a, i); return i + 1; }
    case 'size': {
      const t = toks[i]; let w = null, d = null, j = i;
      const m = t && t.t === 'word' && /^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/.exec(t.v);
      if (m) { w = +m[1]; d = +m[2]; j = i + 1; }
      else if (num(i) !== null) { w = num(i); j = i + 1; const tj = toks[j], tv = tj?.t === 'word' ? tj.v : ''; if (tv === 'x') j++; else if (/^x\d/.test(tv)) { d = +tv.slice(1); j++; } if (d === null) { d = num(j); if (d !== null) j++; } }
      if (w === null || d === null || isNaN(d)) return need(`${key} needs width x depth, like ${key} 8x6`);
      const lo = sp.min as EditorPoint, hi = sp.max as EditorPoint; if (w < lo[0] || d < lo[1] || w > hi[0] || d > hi[1]) E(li, t.c0, toks[j - 1].c1, `${key} goes from ${lo[0]}x${lo[1]} to ${hi[0]}x${hi[1]}.`, true);
      o.p[key] = [clamp(w, lo[0], hi[0]), clamp(d, lo[1], hi[1])]; return j;
    }
    case 'color': {
      const t = toks[i];
      if (t && t.t === 'col') { o.p[key] = t.v; return i + 1; }
      if (t && t.t === 'word' && AC_NAMES[t.v]) { o.p[key] = AC_NAMES[t.v]; return i + 1; }
      if (t && t.t === 'word' && t.v === 'none' && sp.none) { delete o.p[key]; return i + 1; }
      return need(`${key} needs a colour, like ${key} #b83a30 or ${key} red`);
    }
    case 'enum': {
      const t = toks[i];
      if (t && t.t === 'word' && sp.opts!.includes(t.v)) { o.p[key] = t.v; return i + 1; }
      if (t && t.t === 'word') { E(li, t.c0, t.c1, `${key} can be ${sp.opts!.join(', ')}.` + suggest(t.v, sp.opts!)); return i + 1; }
      return need(`${key} can be ${sp.opts!.join(', ')}.`);
    }
    case 'text': { const t = toks[i]; if (!t || t.t !== 'str') return need(`${key} needs some words in quotes, like ${key} "…"`); o.p[key] = t.v; return i + 1; }
    case 'lines': { const t = toks[i]; if (!t || t.t !== 'str') return need(`${key} needs some words in quotes, like ${key} "…"`); const lines = o.p[key] as string[] | undefined; o.p[key] = [...(lines || []), t.v]; return i + 1; }
    case 'script': { const t = toks[i]; if (!t || t.t !== 'str') return need(`${key} needs some words in quotes, like ${key} "…"`); const lines = o.p[sp.prop!] as EditorScriptLine[] | undefined; o.p[sp.prop!] = [...(lines || []), [sp.role!, t.v]]; return i + 1; }
    case 'points': {
      const arr: EditorPoint[] = []; let j = i;
      while (num(j) !== null && num(j + 1) !== null) { arr.push([num(j)!, num(j + 1)!]); j += 2; }
      if (num(j) !== null) { E(li, toks[j].c0, toks[j].c1, 'Points come in pairs: east, south.'); j++; }
      if (!arr.length) return need(`${key} needs pairs of numbers, like ${key} 0,0 6,2 10,8`);
      const points = o.p[key] as EditorPoint[] | undefined; o.p[key] = [...(points || []), ...arr]; return j;
    }
  }
  return i;
}
function readProps(o: EditorObject, toks: EditorToken[], i: number, li: number, E: EditorParseError): void {
  const K = AK[o.kind];
  while (i < toks.length) {
    const t = toks[i];
    if (t.t === 'str') {
      if (K.named && !o._named) { o.name = t.v; o._named = 1; i++; continue; }
      E(li, t.c0, t.c1, K.named ? 'This already has a name. Words in quotes need a word in front, like say "…"' : `A ${K.label.toLowerCase()} doesn’t take a name.`); i++; continue;
    }
    if (t.t !== 'word') { E(li, t.c0, t.c1, t.t === 'col' ? 'A colour on its own — which part is it for? (like color #b83a30)' : 'A number on its own — what is it for? (like at 4, 2 or scale 1.5)'); i++; continue; }
    const w = t.v;
    if (K.variants && K.variants.includes(w)) { o.variant = w; i++; continue; }
    const key = K.alias[w] && K.keys[K.alias[w]] ? K.alias[w] : w;
    const sp = K.keys[key];
    // a word that is both a setting and one of its own values ("lit") stands for the value when no value follows
    const tn = toks[i + 1], nv = tn?.t === 'word' ? tn.v : '';
    if (sp && sp.t === 'enum' && sp.opts!.includes(w) && !sp.opts!.includes(nv)) { o.p[key] = w; i++; continue; }
    if (sp) { i = readValue(o, K, sp.t === 'script' ? w : key, sp, toks, i + 1, li, E, t); continue; }
    if (K.bare[w]) { o.p[K.bare[w]] = w; i++; continue; }
    E(li, t.c0, t.c1, `A ${K.label.toLowerCase()} doesn’t know “${t.raw}”.` + suggest(w, K.words));
    i++;
  }
}
function readHeader(toks: EditorToken[], li: number, E: EditorParseError): EditorHeader {
  const hd: EditorHeader = { name: 'Unnamed place', x: 0, z: 0, r: 24, title: '' };
  for (let i = 1; i < toks.length;) {
    const t = toks[i];
    if (t.t === 'str' && i === 1) { hd.name = t.v; i++; continue; }
    const t1 = toks[i + 1], t2 = toks[i + 2];
    if (t.t === 'word' && t.v === 'at' && t1?.t === 'num' && t2?.t === 'num') { hd.x = t1.v; hd.z = t2.v; i += 3; continue; }
    if (t.t === 'word' && (t.v === 'radius' || t.v === 'size') && t1?.t === 'num') { hd.r = clamp(t1.v, 4, 120); i += 2; continue; }
    if (t.t === 'word' && (t.v === 'title' || t.v === 'subtitle') && t1?.t === 'str') { hd.title = t1.v; i += 2; continue; }
    E(li, t.c0, t.c1, t.t === 'str' ? 'An area’s name comes straight after the word area.' : `An area line knows: a "name", at x, z, radius and title.` + (t.t === 'word' ? suggest(t.v, ['at', 'radius', 'title']) : ''));
    i++;
  }
  return hd;
}
// text → { hdr, objs: [{ kind, variant, name, p, line0, line1, comment }], errs: [{ line, c0, c1, msg, warn }], more: [further areas] }
function aparse(text: string): EditorParseResult {
  const lines = String(text).split('\n');
  const first: EditorParsedArea = { hdr: null, objs: [], errs: [], line0: 0 }, out: EditorParsedArea[] = [first];
  let A = first, cur: EditorObject | null = null;
  const E: EditorParseError = (line, c0, c1, msg, warn) => { A.errs.push({ line, c0, c1, msg, warn: !!warn }); if (!warn && cur) cur.bad = true; };
  for (let li = 0; li < lines.length; li++) {
    const raw = lines[li], { toks, comment, err } = atokenize(raw);
    const indented = /^[ \t]/.test(raw);
    if (!toks.length) { if (!indented || !cur) cur = null; if (err) E(li, err.c0, err.c1, err.msg); if (!raw.trim()) cur = null; continue; }
    if (indented && cur) { if (err) E(li, err.c0, err.c1, err.msg); readProps(cur, toks, 0, li, E); cur.line1 = li; continue; }
    cur = null;
    if (err) E(li, err.c0, err.c1, err.msg);
    const t0 = toks[0];
    if (t0.t !== 'word') { E(li, t0.c0, t0.c1, 'Each line starts with what it is, like tree or house.'); cur = null; continue; }
    if (t0.v === 'area') {
      if (A.hdr) { A = { hdr: null, objs: [], errs: [], line0: li }; out.push(A); }
      A.hdr = readHeader(toks, li, E); A.hdr.line = li; cur = null; continue;
    }
    const K = AK[t0.v] || AK[AKA[t0.v]];
    if (!K) { E(li, t0.c0, t0.c1, `I don’t know “${t0.raw}”.` + suggest(t0.v, [...Object.keys(AK), 'area'])); cur = null; continue; }
    const o: EditorObject = { kind: K.name, variant: null, name: '', p: {}, line0: li, line1: li, comment: comment ? comment.text : '' };
    if (AKA[t0.v] && K.variants && K.variants.includes(t0.v)) o.variant = t0.v;   // "orchard" is a grove, "cottage" a house
    cur = o;
    if (err) o.bad = true;
    readProps(o, toks, 1, li, E);
    delete o._named;
    if (K.variants && !o.variant) o.variant = K.def;
    if (K.multi && (!o.p.points || o.p.points.length < 2)) { E(li, t0.c0, t0.c1, `A ${K.label.toLowerCase()} needs at least two points, like points 0,0 6,2`); continue; }
    if (!K.multi && !o.p.at) o.p.at = [0, 0];
    A.objs.push(o);
  }
  // a line with a mistake in it isn't built until it's put right
  for (const ar of out) ar.objs = ar.objs.filter((o: EditorObject) => !o.bad);
  return { ...first, more: out.slice(1) };
}
