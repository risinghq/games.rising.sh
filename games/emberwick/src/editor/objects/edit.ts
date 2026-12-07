import type { EditorArea, EditorPoint } from "../../areas/types.js";
import { aheader, aserialize } from "../../areas/text/write.js";
import { AREAS } from "../../areas/runtime/area-registry/registry.js";
import type { EditorOpts } from "../types-state.js";
import { EDIT } from "../types-state.js";
import type { EditorDraft } from "../tool-looks.js";
import { edRebuildOv } from "../overlay/rebuild.js";
import { edPushHist } from "../history.js";
import { edHint, edRefreshAll } from "../view-slot.js";
import { renderInspectorSlot as edRenderInspector } from "../inspector/render-slot.js";
import { edCodeMarks, edLineTop, edRevealLine } from "../text.js";
import { edKeyHelp } from "../dialogs/key-help.js";
import { edNewArea } from "./area.js";

export function edSelect(i: number, o: EditorOpts = {}) {
  EDIT.sel = i;
  edRenderInspector();
  edHint();
  if (i >= 0 && EDIT.area && EDIT.area.objs[i])
    edKeyHelp(EDIT.area.objs[i].kind);
  edCodeMarks();
  if (i >= 0 && o.reveal !== false) edRevealLine();
  edRebuildOv();
}

// change the text (from the gui): rebuild, keep history, refresh the panels
export function edCommit(text: string, o: EditorOpts = {}) {
  const a = EDIT.area;
  if (!a) return;
  if (text === a.text) return;
  AREAS.setText(a, text);
  if (!o.noHist) edPushHist(a);
  if (o.sel !== undefined) EDIT.sel = o.sel;
  if (EDIT.sel >= a.objs.length) EDIT.sel = -1;
  edRefreshAll(o);
}

export function edLines(a: EditorArea) {
  return a.text.split("\n");
}

export function edReplaceObj(i: number, obj: EditorDraft) {
  // write one object back into its own lines, leaving the rest of the text alone
  const a = EDIT.area,
    old = a && a.objs[i];
  if (!old) return;
  const L = edLines(a);
  L.splice(
    old.line0,
    old.line1 - old.line0 + 1,
    ...aserialize(obj).split("\n"),
  );
  edCommit(edFit(a, L, obj).join("\n"), { sel: i });
}

// keep an area's ring round everything in it: when something lands outside, the radius grows in the same edit
function edFit(a: EditorArea, L: string[], obj: EditorDraft) {
  if (!a.hdr || a.hdr.r >= 120) return L;
  let far = 0;
  for (const [x, z] of obj.p.points || (obj.p.at ? [obj.p.at] : []))
    far = Math.max(far, Math.hypot(x, z));
  if (obj.p.radius && obj.kind !== "npc") far += obj.p.radius; // groves, ponds and flocks spread round their middle
  if (far <= a.hdr.r - 1) return L;
  const h2 = { ...a.hdr, r: Math.min(120, Math.ceil(far + 3)) };
  if (a.hdr.line !== undefined && /^\s*area\b/i.test(L[a.hdr.line] || ""))
    L[a.hdr.line] = aheader(h2);
  else L.unshift(aheader(h2));
  return L;
}

export function edAddObj(obj: EditorDraft, o: EditorOpts = {}) {
  let a = EDIT.area;
  if (!a) a = edNewArea(null, { x: EDIT.cam.tx, z: EDIT.cam.tz, quiet: true });
  const L = a.text.replace(/\s*$/, "").split("\n");
  L.push(...aserialize(obj).split("\n"));
  edCommit(edFit(a, L, obj).join("\n") + "\n", { sel: -1 });
  EDIT.sel = o.select === false ? -1 : a.objs.length - 1;
  EDIT.lastAdded = a.objs.length - 1;
  edRenderInspector();
  edCodeMarks();
  EDIT.sel >= 0 ? edRevealLine() : edRevealLast();
  edRebuildOv();
  edHint();
}

function edRevealLast() {
  const ui = EDIT.ui;
  if (!ui) return;
  const a = EDIT.area,
    o = a && a.objs[a.objs.length - 1],
    ta = ui.ta;
  if (o) {
    const top = edLineTop(o.line0);
    if (top > ta.scrollTop + ta.clientHeight - 30)
      ta.scrollTop = top - ta.clientHeight * 0.6;
  }
}

export function edDeleteSel() {
  const a = EDIT.area,
    i = EDIT.sel;
  if (!a || i < 0) return;
  const o = a.objs[i];
  if (!o) return;
  const L = edLines(a);
  L.splice(o.line0, o.line1 - o.line0 + 1);
  edCommit(L.join("\n"), { sel: -1 });
}

export function edDuplicate() {
  const a = EDIT.area,
    o = a && a.objs[EDIT.sel];
  if (!o) return;
  const c: EditorDraft = {
    kind: o.kind,
    variant: o.variant,
    name: o.name,
    p: JSON.parse(JSON.stringify(o.p)),
  };
  if (c.name)
    c.name = c.name.replace(/( \d+)?$/, (m) => " " + ((parseInt(m) || 1) + 1));
  if (c.p.at) c.p.at = [c.p.at![0] + 2, c.p.at![1] + 2];
  if (c.p.points)
    c.p.points = c.p.points!.map(([x, z]: EditorPoint) => [x + 2, z + 2]);
  edAddObj(c);
}

export function edObjCopy(i: number): EditorDraft {
  const o = EDIT.area!.objs[i]!;
  return {
    kind: o.kind,
    variant: o.variant,
    name: o.name,
    p: JSON.parse(JSON.stringify(o.p)),
    comment: o.comment,
  };
}
