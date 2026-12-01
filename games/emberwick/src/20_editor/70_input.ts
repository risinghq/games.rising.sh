// ---- input --------------------------------------------------------------------------------------------------------------------
function edBind() {
  if (EDIT.bound) return; EDIT.bound = true;
  const el = renderer.domElement;
  addEventListener('keydown', (e) => {
    if (e.code === 'F2' && !e.repeat) { e.preventDefault(); if (EDIT.on) editClose(); else if (!CAM.intro && !UI.modalOpen() && $('ending').hidden) editOpen(); return; }
    if (!EDIT.on) return;
    const target = e.target instanceof HTMLElement ? e.target : null;
    const inField = target !== null && /INPUT|TEXTAREA|SELECT/.test(target.tagName);
    const mod = e.ctrlKey || e.metaKey;
    if (mod && (e.code === 'KeyZ' || e.code === 'KeyY')) { e.preventDefault(); edUndo(e.code === 'KeyY' || e.shiftKey ? 1 : -1); return; }
    if (EDIT.modal) { if (e.code === 'Escape') { e.preventDefault(); edCloseModal(); } return; }
    if (inField) { if (e.code === 'Escape') target?.blur(); return; }
    if (target instanceof HTMLButtonElement && (e.code === 'Space' || e.code === 'Enter')) return;
    EDIT.keys.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
    if (e.code === 'Escape') { if (EDIT.tool) edSetTool(null); else if (EDIT.sel >= 0) edSelect(-1); return; }
    if ((e.code === 'Delete' || e.code === 'Backspace')) { e.preventDefault(); if (EDIT.tool && EDIT.tool.multi && EDIT.tool.pts.length) { EDIT.tool.pts.pop(); edRebuildOv(); } else edDeleteSel(); return; }
    if (e.code === 'Enter' && EDIT.tool && EDIT.tool.multi) { edFinishLine(); return; }
    if (e.code === 'KeyR' && !mod) { edRotateSel(e.shiftKey ? -15 : 15); return; }
    if (e.code === 'KeyD' && mod) { e.preventDefault(); edDuplicate(); return; }
    if (e.code === 'KeyF' && !mod) { const h = edSelHandle(); if (h && h.anchor) edFly(h.anchor.x, h.anchor.z, Math.max(14, h.anchor.r * 4)); else if (EDIT.area) edFly(EDIT.area.hdr!.x, EDIT.area.hdr!.z); return; }
    if (e.code === 'KeyT' && !mod) { edToggleView(); return; }
    if (e.code === 'Equal' || e.code === 'NumpadAdd') EDIT.cam.distT = clamp(EDIT.cam.distT * 0.85, 6, 140);
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') EDIT.cam.distT = clamp(EDIT.cam.distT * 1.18, 6, 140);
  });
  addEventListener('keyup', (e) => EDIT.keys.delete(e.code));
  addEventListener('resize', () => { if (EDIT.on && EDIT.ui) { clearTimeout(EDIT.rsT); EDIT.rsT = setTimeout(() => { edHighlight(); edHint(); }, 150); } });
  addEventListener('blur', () => EDIT.keys.clear());
  el.addEventListener('wheel', (e) => { if (!EDIT.on) return; e.preventDefault(); EDIT.cam.distT = clamp(EDIT.cam.distT * (e.deltaY > 0 ? 1.12 : 0.89), 6, 140); }, { passive: false });
  el.addEventListener('dblclick', (e) => { if (!EDIT.on) return; if (EDIT.tool && EDIT.tool.multi) { edFinishLine(); return; } const p = edPick(e.clientX, e.clientY); if (p && p.h && p.h.anchor) edFly(p.h.anchor.x, p.h.anchor.z); });
  el.addEventListener('pointerdown', (e) => {
    if (!EDIT.on) return;
    try { el.setPointerCapture(e.pointerId); } catch (er) { /* synthetic events */ }
    if (e.pointerType === 'touch') {   // two fingers: pinch to zoom, twist to turn
      EDIT.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (EDIT.touches.size === 2) {
        const [p, q] = [...EDIT.touches.values()];
        if (EDIT.drag && EDIT.drag.preview && EDIT.ov) { EDIT.ov?.remove(EDIT.drag.preview); }
        if (EDIT.drag && EDIT.drag.h && EDIT.drag.h.group) EDIT.drag.h.group.position.set(0, 0, 0);
        EDIT.drag = { id: e.pointerId, btn: 0, x0: 0, y0: 0, x: 0, y: 0, touch: true, mode: 'pinch', d0: Math.hypot(p.x - q.x, p.y - q.y), a0: Math.atan2(q.y - p.y, q.x - p.x), dist0: EDIT.cam.distT, yaw0: EDIT.cam.yawT, moved: 99 };
        return;
      }
      if (EDIT.touches.size > 2) return;
    }
    EDIT.mx = e.clientX; EDIT.my = e.clientY;
    const d: EditorDrag = { id: e.pointerId, btn: e.button, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: 0, mode: null, touch: e.pointerType === 'touch' };
    EDIT.drag = d;
    if (e.button === 2 || e.button === 1) { d.mode = e.button === 2 ? 'orbit' : 'pan'; d.g = edGround(e.clientX, e.clientY); return; }
    if (EDIT.tool) { d.mode = 'tool'; return; }
    const p = edPick(e.clientX, e.clientY);
    d.pick = p;
    if (p && p.pin) d.mode = 'area?';
    else if (p && p.point !== undefined) d.mode = 'point?';
    else if (p && p.h) d.mode = 'move?';
    else { d.mode = 'pan'; d.g = edGround(e.clientX, e.clientY); }
  });
  el.addEventListener('pointermove', (e) => {
    if (!EDIT.on) return;
    if (e.pointerType === 'touch' && EDIT.touches.has(e.pointerId)) EDIT.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (EDIT.drag && EDIT.drag.mode === 'pinch') {
      if (EDIT.touches.size < 2) return;
      const [p, q] = [...EDIT.touches.values()], d = EDIT.drag;
      EDIT.cam.distT = clamp(d.dist0! * d.d0! / Math.max(20, Math.hypot(p.x - q.x, p.y - q.y)), 6, 140);
      EDIT.cam.yawT = d.yaw0! - (Math.atan2(q.y - p.y, q.x - p.x) - d.a0!);
      return;
    }
    EDIT.mx = e.clientX; EDIT.my = e.clientY; EDIT.mT = performance.now();
    const d = EDIT.drag;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.moved += Math.abs(dx) + Math.abs(dy);
    const C = EDIT.cam;
    if (d.mode === 'orbit') { C.yawT -= dx * 0.006; C.pitchT = clamp(C.pitchT + dy * 0.005, 0.3, 1.5); return; }
    if (d.mode === 'pan') {
      if (!d.g) return;
      C.goal = null;
      // keep the grabbed point of ground under the mouse
      C.yaw = C.yawT; C.pitch = C.pitchT; C.dist = C.distT; editorCamera(0); camera.updateMatrixWorld();
      const g = edGround(e.clientX, e.clientY); if (!g) return;
      C.tx += d.g.x - g.x; C.tz += d.g.z - g.z; return;
    }
    if (d.moved < 5) return;
    if (d.mode === 'move?' || d.mode === 'point?' || d.mode === 'area?') edDragStart(d);
    if (d.mode === 'move' || d.mode === 'point' || d.mode === 'area') edDragMove(d, e.clientX, e.clientY);
  });
  const up = (e: PointerEvent) => {
    if (!EDIT.on) return;
    EDIT.touches.delete(e.pointerId);
    if (EDIT.drag && EDIT.drag.mode === 'pinch') { if (!EDIT.touches.size) EDIT.drag = null; return; }
    const d = EDIT.drag;
    if (!d || d.id !== e.pointerId) return;
    EDIT.drag = null;
    if (d.mode === 'tool' && d.moved < 8) {
      const p = edGround(e.clientX, e.clientY); if (!p) return;
      if (EDIT.tool!.multi) { EDIT.tool!.pts.push([edSnapW(p.x, 'x'), edSnapW(p.z, 'z')]); edRebuildOv(); edHint(); }
      else edPlaceAt(p);
      return;
    }
    if (d.mode === 'tool' && d.moved >= 8 && d.btn === 0) return;
    if (d.btn === 2 && d.moved < 6 && EDIT.tool) { if (EDIT.tool.multi && EDIT.tool.pts.length >= 2) edFinishLine(); else edSetTool(null); return; }
    if (d.mode === 'move' || d.mode === 'point' || d.mode === 'area') { edDragEnd(d); return; }
    if (d.moved < 6 && d.btn === 0) {
      const p = d.pick;
      if (p && p.h) { if (p.h.area !== EDIT.area) edSetArea(p.h.area, { fly: false }); edSelect(EDIT.area!.objs.indexOf(p.h.obj)); }
      else if (p && p.pin) edSelect(-1);
      else if (!p) edSelect(-1);
    }
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', () => { if (EDIT.ghost) EDIT.ghost.group.visible = false; });
}
// snap world points relative to the area's centre, so they come out round in the text
function edSnapW(v: number, axis: 'x' | 'z') { const a = EDIT.area, o = a && a.hdr ? (axis === 'x' ? a.hdr.x : a.hdr.z) : 0; return o + edSnap(v - o); }
function edDragStart(d: EditorDrag) {
  const p = d.pick, g0 = edGround(d.x0, d.y0);
  if (!g0) { d.mode = null; return; }
  d.g0 = g0;
  if (d.mode === 'area?') { d.mode = 'area'; d.a = p!.pin; return; }
  if (d.mode === 'point?') { d.mode = 'point'; d.h = p!.h!; d.i = p!.point; if (EDIT.area!.objs.indexOf(p!.h!.obj) !== EDIT.sel) edSelect(EDIT.area!.objs.indexOf(p!.h!.obj), { reveal: false }); return; }
  d.mode = 'move'; d.h = p!.h!;
  if (d.h.area !== EDIT.area) edSetArea(d.h.area, { fly: false });
  edSelect(EDIT.area!.objs.indexOf(d.h.obj), { reveal: false });
}
function edDragMove(d: EditorDrag, cx: number, cy: number) {
  const g = edGround(cx, cy); if (!g) return;
  const dx = g.x - d.g0!.x, dz = g.z - d.g0!.z;
  d.dx = dx; d.dz = dz;
  if (d.mode === 'move') {
    const h = d.h!, sx = edSnapRel(h, dx, 'x'), sz = edSnapRel(h, dz, 'z');
    const ax = h.anchor ? h.anchor.x : g.x, az = h.anchor ? h.anchor.z : g.z;
    if (h.group) h.group.position.set(sx, terrainH(ax + sx, az + sz) - terrainH(ax, az), sz);
    d.sx = sx; d.sz = sz;
    if (EDIT.selMesh) EDIT.selMesh.position.set(sx, 0, sz);
  } else if (d.mode === 'area') {
    const a = d.a!, sx = Math.round(dx), sz = Math.round(dz);
    for (const h of a.handles) if (h.group) h.group.position.set(sx, 0, sz);
    for (const c of EDIT.ov?.children ?? []) if (c.userData.area === a) { const b = c.userData.base; if (b) c.position.set(b.x + sx, b.y, b.z + sz); else c.position.set(sx, 0, sz); }
    d.sx = sx; d.sz = sz;
  } else if (d.mode === 'point') {
    const a = EDIT.area!, o = a.objs[EDIT.sel]; if (!o || !o.p.points) return;
    const pt = o.p.points[d.i!], x = edSnap(pt[0] + dx), z = edSnap(pt[1] + dz);
    d.np = [x, z];
    // redraw just the line being bent
    const pts = o.p.points.map((q: EditorPoint, k: number) => (k === d.i ? [a.hdr!.x + x, a.hdr!.z + z] : [a.hdr!.x + q[0], a.hdr!.z + q[1]]) as EditorPoint);
    if (d.preview) { EDIT.ov?.remove(d.preview); d.preview.geometry.dispose(); }
    const runtime = editorRuntime(); if (!runtime) return;
    d.preview = edRibbon(pts, false, o.kind === 'path' ? (o.p.width ?? 2.4) : 0.35, runtime.mats.draw, { order: 26, lift: 0.15, round: true });
    EDIT.ov?.add(d.preview);
  }
}
function edSnapRel(h: EditorHandle, v: number, axis: 'x' | 'z') {   // move by an amount that leaves the object's own position on the snap grid
  const at = h.obj.p.at || (h.obj.p.points && h.obj.p.points[0]) || [0, 0], base = axis === 'x' ? at[0] : at[1];
  return edSnap(base + v) - base;
}
function edDragEnd(d: EditorDrag) {
  const a = EDIT.area;
  if (d.preview) { EDIT.ov?.remove(d.preview); d.preview.geometry.dispose(); }
  if (d.mode === 'move' && d.sx !== undefined) {
    const i = a!.objs.indexOf(d.h!.obj);
    if (i < 0 || (!d.sx && !d.sz)) { if (d.h!.group) d.h!.group!.position.set(0, 0, 0); edRebuildOv(); return; }
    const c = edObjCopy(i);
    if (c.p.at) c.p.at = [edSnap(c.p.at![0] + d.sx!), edSnap(c.p.at![1] + d.sz!)];
    if (c.p.points) c.p.points = c.p.points!.map(([x, z]: EditorPoint) => [edSnap(x + d.sx!), edSnap(z + d.sz!)]);
    if (c.p.route) c.p.route = c.p.route!.map(([x, z]: EditorPoint) => [edSnap(x + d.sx!), edSnap(z + d.sz!)]);
    edReplaceObj(i, c);
  } else if (d.mode === 'point' && d.np) {
    const c = edObjCopy(EDIT.sel); c.p.points![d.i!] = d.np; edReplaceObj(EDIT.sel, c);
  } else if (d.mode === 'area' && (d.sx || d.sz)) {
    const L = edLines(a!), hd = { ...a!.hdr!, x: a!.hdr!.x + d.sx!, z: a!.hdr!.z + d.sz! };
    if (a!.hdr!.line !== undefined && /^\s*area\b/i.test(L[a!.hdr!.line] || '')) L[a!.hdr!.line] = aheader(hd); else L.unshift(aheader(hd));
    edCommit(L.join('\n'));
  } else edRebuildOv();
}
