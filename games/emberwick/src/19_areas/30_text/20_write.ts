// ---- writing the text -----------------------------------------------------------------------------------------------------
const fnum = (v: number, d = 2) => { const k = 10 ** d; const s = String(Math.round(v * k) / k); return s === '-0' ? '0' : s; };
const fq = (s: string) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
interface EditorWritable { kind: string; variant: string | null; name: string; p: EditorProps; comment?: string }
function aserialize(o: EditorWritable) {
  const K = AK[o.kind], parts = [K.name], cont = [];
  if (K.variants) parts.push(o.variant || K.def!);
  if (o.name) parts.push(fq(o.name));
  for (const key of K.korder) {
    const v = o.p[key]; if (v === undefined || v === null) continue;
    const sp = K.keys[key];
    switch (sp.t) {
      case 'xy': parts.push(key, fnum(v[0]) + ', ' + fnum(v[1])); break;
      case 'num': case 'int': parts.push(key, fnum(v, key === 'rot' ? 0 : 2)); break;
      case 'size': parts.push(key, fnum(v[0]) + 'x' + fnum(v[1])); break;
      case 'color': parts.push(key, v); break;
      case 'enum': if (sp.bare) parts.push(v); else parts.push(key, v); break;
      case 'text': if (v !== '') parts.push(key, fq(v)); break;
      case 'points': if (v.length) parts.push(key, v.map((p: EditorPoint) => fnum(p[0]) + ',' + fnum(p[1])).join(' ')); break;
      case 'lines': for (const s of v) cont.push(`  ${key} ${fq(s)}`); break;
      case 'script': for (const [r, s] of v) cont.push(`  ${r} ${fq(s)}`); break;
    }
  }
  return [parts.join(' ') + (o.comment ? '  ' + o.comment : ''), ...cont].join('\n');
}
function aheader(hd: EditorHeader) { return `area ${fq(hd.name)} at ${fnum(hd.x, 1)}, ${fnum(hd.z, 1)} radius ${fnum(hd.r, 1)}` + (hd.title ? ` title ${fq(hd.title)}` : ''); }
// resolved settings for an object: what the text says, with the kind's defaults filled in
function aprops(o: EditorObject): EditorProps {
  const K = AK[o.kind], P: EditorProps = {};
  for (const [k, sp] of entriesAny(K.props)) { let v = o.p[k]; if (v === undefined) v = typeof sp.def === 'function' ? sp.def(o.variant || K.def) : sp.def; P[k] = Array.isArray(v) ? v.map((x: unknown) => Array.isArray(x) ? x.slice() : x) : v; }
  return P;
}
