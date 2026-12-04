// ---- areas, selection, tools --------------------------------------------------------------------------------------------------
import { qsaAll } from '../core/shared.js';
import { renderer } from '../world/scene.js';
import { IVEG } from '../reg_a/vegetation-types.js';
import { UI } from '../ui/compose.js';
import { EditorArea, EditorHandle, EditorPoint, EditorProps } from '../areas/types.js';
import { AK } from '../areas/catalogue/kinds.js';
import { aheader, aserialize } from '../areas/text/write.js';
import { AREAS } from '../areas/runtime/area-registry/registry.js';
import { AREA_EXAMPLE, areaTemplate } from '../areas/runtime/area-templates.js';
import { EDIT, EditorOpts, EditorTool } from './types_state.js';
import { ED_NAMES } from './ui_assets.js';
import { edFly } from './camera_pick.js';
import { edRebuildOv } from './overlay/rebuild.js';
import { edGhostBuild, edGhostClear } from './ghost.js';
import { edHist, edPushHist } from './history.js';
import { edHint, edRefreshAll } from './panels/hint.js';
import { edRenderInspector } from './inspector/index.js';
import { edCodeMarks, edFlushText, edLineTop, edRevealLine } from './text.js';
import { edKeyHelp } from './dialogs/key_help.js';

export function edSelHandle(): EditorHandle | null { const a = EDIT.area; if (!a || EDIT.sel < 0) return null; const o = a.objs[EDIT.sel]; return o ? a.handles.find((h) => h.obj === o) || null : null; }
export function edSetArea(a: EditorArea | null | undefined, o: EditorOpts = {}) {
  edFlushText();
  EDIT.area = a ?? null; EDIT.sel = -1; EDIT.hover = null;
  if (a) { edHist(a); AREAS.cur = a.id; if (o.fly !== false && a.hdr) edFly(a.hdr.x, a.hdr.z, Math.max(30, a.hdr.r * 1.6)); }
  edRefreshAll();
}
export function edSelect(i: number, o: EditorOpts = {}) {
  EDIT.sel = i;
  edRenderInspector(); edHint();
  if (i >= 0 && EDIT.area && EDIT.area.objs[i]) edKeyHelp(EDIT.area.objs[i].kind);
  edCodeMarks();
  if (i >= 0 && o.reveal !== false) edRevealLine();
  edRebuildOv();
}
export function edSetTool(t: { kind: string; variant: string | null; rot?: number } | null) {
  edGhostClear();
  EDIT.tool = t ? { ...t, pts: [], rot: t.rot || 0 } : null;
  if (t && AK[t.kind]) { EDIT.tool!.multi = AK[t.kind].multi; edRollLooks(EDIT.tool!); }
  for (const b of qsaAll('.ed-item')) b.setAttribute('aria-pressed', String(!!t && b.dataset.kind === t.kind));
  renderer.domElement.style.cursor = t ? 'copy' : '';
  if (EDIT.ui) edRenderInspector();
  edHint(); edRebuildOv();
}
// change the text (from the gui): rebuild, keep history, refresh the panels
export function edCommit(text: string, o: EditorOpts = {}) {
  const a = EDIT.area; if (!a) return;
  if (text === a.text) return;
  AREAS.setText(a, text);
  if (!o.noHist) edPushHist(a);
  if (o.sel !== undefined) EDIT.sel = o.sel;
  if (EDIT.sel >= a.objs.length) EDIT.sel = -1;
  edRefreshAll(o);
}
export function edLines(a: EditorArea) { return a.text.split('\n'); }
export interface EditorDraft { kind: string; variant: string | null; name: string; p: EditorProps; comment?: string; key?: string; line0?: number; line1?: number }
export function edReplaceObj(i: number, obj: EditorDraft) {   // write one object back into its own lines, leaving the rest of the text alone
  const a = EDIT.area, old = a && a.objs[i]; if (!old) return;
  const L = edLines(a);
  L.splice(old.line0, old.line1 - old.line0 + 1, ...aserialize(obj).split('\n'));
  edCommit(edFit(a, L, obj).join('\n'), { sel: i });
}
// keep an area's ring round everything in it: when something lands outside, the radius grows in the same edit
function edFit(a: EditorArea, L: string[], obj: EditorDraft) {
  if (!a.hdr || a.hdr.r >= 120) return L;
  let far = 0; for (const [x, z] of obj.p.points || (obj.p.at ? [obj.p.at] : [])) far = Math.max(far, Math.hypot(x, z));
  if (obj.p.radius && obj.kind !== 'npc') far += obj.p.radius;   // groves, ponds and flocks spread round their middle
  if (far <= a.hdr.r - 1) return L;
  const h2 = { ...a.hdr, r: Math.min(120, Math.ceil(far + 3)) };
  if (a.hdr.line !== undefined && /^\s*area\b/i.test(L[a.hdr.line] || '')) L[a.hdr.line] = aheader(h2); else L.unshift(aheader(h2));
  return L;
}
// the area a new thing at x, z goes in: the current one if it's inside it, else the one it's inside,
// else the current one stretched to reach — or, if that's too far, a new place right there
export function edAreaAt(x: number, z: number) {
  let a = EDIT.area;
  const inside = (ar: EditorArea | null | undefined) => ar && ar.hdr && Math.hypot(x - ar.hdr.x, z - ar.hdr.z) < ar.hdr.r;
  if (!inside(a)) {
    const other = AREAS.at(x, z);
    if (other) { edSetArea(other, { fly: false }); a = other; }
    else if (a && a.hdr && Math.hypot(x - a.hdr.x, z - a.hdr.z) > 112) a = null;
  }
  return a || edNewArea(null, { x, z, quiet: true });
}
function edAddObj(obj: EditorDraft, o: EditorOpts = {}) {
  let a = EDIT.area;
  if (!a) a = edNewArea(null, { x: EDIT.cam.tx, z: EDIT.cam.tz, quiet: true });
  const L = a.text.replace(/\s*$/, '').split('\n');
  L.push(...aserialize(obj).split('\n'));
  edCommit(edFit(a, L, obj).join('\n') + '\n', { sel: -1 });
  EDIT.sel = o.select === false ? -1 : a.objs.length - 1;
  EDIT.lastAdded = a.objs.length - 1;
  edRenderInspector(); edCodeMarks(); EDIT.sel >= 0 ? edRevealLine() : edRevealLast(); edRebuildOv(); edHint();
}
function edRevealLast() { const ui = EDIT.ui; if (!ui) return; const a = EDIT.area, o = a && a.objs[a.objs.length - 1], ta = ui.ta; if (o) { const top = edLineTop(o.line0); if (top > ta.scrollTop + ta.clientHeight - 30) ta.scrollTop = top - ta.clientHeight * 0.6; } }
export function edDeleteSel() {
  const a = EDIT.area, i = EDIT.sel; if (!a || i < 0) return;
  const o = a.objs[i], L = edLines(a);
  L.splice(o.line0, o.line1 - o.line0 + 1);
  edCommit(L.join('\n'), { sel: -1 });
}
export function edDuplicate() {
  const a = EDIT.area, o = a && a.objs[EDIT.sel]; if (!o) return;
  const c: EditorDraft = { kind: o.kind, variant: o.variant, name: o.name, p: JSON.parse(JSON.stringify(o.p)) };
  if (c.name) c.name = c.name.replace(/( \d+)?$/, (m) => ' ' + ((parseInt(m) || 1) + 1));
  if (c.p.at) c.p.at = [c.p.at![0] + 2, c.p.at![1] + 2];
  if (c.p.points) c.p.points = c.p.points!.map(([x, z]: EditorPoint) => [x + 2, z + 2]);
  edAddObj(c);
}
export function edObjCopy(i: number): EditorDraft { const o = EDIT.area!.objs[i]; return { kind: o.kind, variant: o.variant, name: o.name, p: JSON.parse(JSON.stringify(o.p)), comment: o.comment }; }
export function edRotateSel(d: number) {
  const T = EDIT.tool;
  if (T && !T.multi) { T.rot = (((T.rot || 0) + d) % 360 + 360) % 360; if (EDIT.ghost) edGhostBuild({ x: EDIT.ghost.x + EDIT.ghost.group.position.x, z: EDIT.ghost.z + EDIT.ghost.group.position.z }); edHint(); return; }
  const i = EDIT.sel, a = EDIT.area; if (!a || i < 0 || !AK[a.objs[i].kind].rot) return;
  const c = edObjCopy(i); c.p.rot = (((c.p.rot || 0) + d) % 360 + 360) % 360; if (!c.p.rot) delete c.p.rot;
  edReplaceObj(i, c);
}
export const edSnap = (v: number) => EDIT.snap ? Math.round(v / EDIT.snap) * EDIT.snap : Math.round(v * 100) / 100;
export function edNewArea(kind?: string | null, at?: { x?: number; z?: number; quiet?: boolean }) {
  const x = Math.round(at?.x ?? EDIT.cam.tx), z = Math.round(at?.z ?? EDIT.cam.tz);
  let n = 1; while (AREAS.list.some((a) => a.hdr && a.hdr.name === (n === 1 ? 'New place' : 'New place ' + n))) n++;
  const name = n === 1 ? 'New place' : 'New place ' + n;
  const a = AREAS.add(kind === 'example' ? AREA_EXAMPLE(x, z) : areaTemplate(name, x, z));
  edSetArea(a, { fly: !at?.quiet });
  UI.toast('A new place', kind === 'example' ? 'An example hamlet, to take apart.' : at?.quiet ? `Everything you put here belongs to “${a.hdr!.name}”. Click empty ground to name it.` : `“${a.hdr!.name}” — pick things on the left and click to place them.`, 'info', 4);
  return a;
}
export function edPlaceAt(p: { x: number; z: number }) {
  const T = EDIT.tool; if (!T) return;
  const a = edAreaAt(p.x, p.z);
  const K = AK[T.kind];
  const obj = { kind: T.kind, variant: T.variant || (K.variants ? K.def : null), name: '', p: { at: [edSnap(p.x - a.hdr!.x), edSnap(p.z - a.hdr!.z)] as EditorPoint } };
  edToolLooks(T, obj);
  if (T.kind === 'npc') { const used = new Set(AREAS.handles().map((h) => h.obj.name)); obj.name = ED_NAMES.find((n) => !used.has(n)) || 'Stranger'; }
  edAddObj(obj, { select: !K.sticky });
  if (!K.sticky) edSetTool(null);
  else { edRollLooks(T); edGhostClear(); }   // the next one comes out a little different
}
// trees and rocks come out with a random turn and shape (shown in the ghost, kept in the text)
export function edRollLooks(T: EditorTool) { const K = AK[T.kind]; T.autoRot = K.cat === 'Nature' && K.rot ? Math.floor(Math.random() * 24) * 15 : 0; const n = K.plant ? IVEG.kinds.get(K.plant({ variant: (T.variant || K.def)! }))?.length || 1 : 1; T.shape = n > 1 ? 1 + Math.floor(Math.random() * n) : 0; }
export function edToolLooks(T: EditorTool, obj: EditorDraft) { const r = T.rot || T.autoRot || 0; if (r) obj.p.rot = r; if (T.shape) obj.p.shape = T.shape; }
export function edFinishLine() {
  const T = EDIT.tool; if (!T || !T.multi) return;
  if (T.pts.length < 2) { UI.toast('Not yet', 'Click at least two points along the line, then press Enter.', 'info', 2.5); return; }
  const a = edAreaAt(T.pts[0][0], T.pts[0][1]);
  const obj = { kind: T.kind, variant: null, name: '', p: { points: T.pts.map(([x, z]) => [edSnap(x - a.hdr!.x), edSnap(z - a.hdr!.z)] as EditorPoint) } };
  T.pts = []; T.cur = null;
  edAddObj(obj);
  edSetTool(null);
}
