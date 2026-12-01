// ---- input ------------------------------------------------------------------------------------
const KEYS = new Set<string>();
const INPUT: ActorInput = { jx: 0, jy: 0, joy: null, drag: null, target: null, goal: null, run: false, mx: -1, my: -1, mT: -99 };
const marker = (() => {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false }));
  m.renderOrder = 8; scene.add(m); return m;
})();
const _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2();
function screenToGround(cx: number, cy: number, y: number) {
  const r = renderer.domElement.getBoundingClientRect();
  _ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  _ray.setFromCamera(_ndc, camera);
  const o = _ray.ray.origin, d = _ray.ray.direction;
  if (Math.abs(d.y) < 1e-4) return null;
  const t = (y - o.y) / d.y;
  if (t < 0) return null;
  return new V3(o.x + d.x * t, y, o.z + d.z * t);
}
// what's under the cursor: a character, or one of the interactable things
function pickAt(cx: number, cy: number): ActorGoal | null {
  const r = renderer.domElement.getBoundingClientRect();
  let best: ActorGoal | null = null, bd = 44;
  const test = (x: number, y: number, z: number, it: ActorGoal) => {
    _pv.set(x, y, z).project(camera);
    if (_pv.z > 1) return;
    const sx = r.left + (_pv.x * 0.5 + 0.5) * r.width, sy = r.top + (-_pv.y * 0.5 + 0.5) * r.height, d = Math.hypot(sx - cx, sy - cy);
    if (d < bd) { bd = d; best = it; }
  };
  for (const c of CHARS) {
    if (c === player || !c.talkable || !c.root.visible || c.away || PARTY.includes(c as Character)) continue;
    test(c.x, c.smoothY + (c.pose === 'stand' ? 1.0 : 0.7), c.z, { x: c.x, z: c.z, c, reach: 2.4, act: () => startTalk(c) });
  }
  for (const it of interactables()) if (it.kind !== 'npc') test(it.x, (it.y ?? player.y) + 0.4, it.z, { ...it, reach: 2.0 });
  return best;
}
function clickAt(cx: number, cy: number) {
  if (CAM.intro || UI.paused) return;
  if (DLG.active) { dlgAdvance(); return; }
  if (SCENE.active || COMBAT.down) return;
  const it = pickAt(cx, cy);
  if (it) {
    if (Math.hypot(it.x - player.x, it.z - player.z) < it.reach) { it.act(); return; }
    INPUT.goal = it; INPUT.target = new V3(it.x, player.y, it.z);
    return;
  }
  const p = screenToGround(cx, cy, player.y + 0.02);
  if (p) { INPUT.target = p; INPUT.goal = null; marker.position.copy(p); marker.material.opacity = 0.9; marker.scale.setScalar(1.4); }
}
function castSpellKey(k: number, tx?: number, tz?: number) {
  const id = SPELL_ORDER[k - 1];
  if (!id || CAM.intro || UI.paused) return;
  if (!G.spells[id]) { if (G.flags.lantern) UI.toast('Not yet', `Your lantern hasn’t learned this. Draw from ${({ hearth: 'a hearth', forge: 'a forge', candle: 'old candles', wisp: 'a wisp' } as Record<string, string>)[SPELLS[id].kind]}.`, 'info', 2.5); return; }
  if (id === 'wisp' && tx === undefined && performance.now() - INPUT.mT < 6000) {
    const p = screenToGround(INPUT.mx, INPUT.my, player.y);
    if (p && Math.hypot(p.x - player.x, p.z - player.z) > 1.5) { tx = p.x; tz = p.z; }
  }
  cast(id, tx, tz);
}
function dash() {
  if (DLG.active || SCENE.active || COMBAT.down || PV.dashCd > 0 || UI.paused || CAM.intro) return;
  let dx = PV.vx, dz = PV.vz, l = Math.hypot(dx, dz);
  if (l < 0.6) { dx = Math.sin(player.face); dz = Math.cos(player.face); l = 1; }
  PV.dashDir = [dx / l, dz / l]; PV.dashT = 0.2; PV.dashCd = 0.7; PV.iframes = 0.32;
  INPUT.target = null; INPUT.goal = null;
  AUDIO.dash?.();
  for (let i = 0; i < 10; i++) PS.n.spawn(player.x + rnd(-0.2, 0.2), player.y + 0.1, player.z + rnd(-0.2, 0.2), -dx / l * rnd(0.5, 2), rnd(0.2, 0.6), -dz / l * rnd(0.5, 2), rnd(0.4, 0.7), 0.25, 0.7, _pc.set(UG.zone ? 0x8a7a68 : 0xb8a07a), 0.35, 0, { drag: 2, ly: UG.zone ? 1 : 0 });
}
function bindInput(el: HTMLElement) {
  addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return;
    if (EDITOR.active) return;
    if (e.target && (e.target as HTMLElement).tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
    if (CAM.intro) { if (e.code === 'Enter') { e.preventDefault(); $('go').click(); } return; }
    if (UI.modalOpen()) {
      if (e.code === 'Escape' || (e.code === 'KeyJ' && !$('journal').hidden) || (e.code === 'KeyM' && !$('worldmap').hidden)) { e.preventDefault(); UI.closeModals(); }
      return;
    }
    if (!$('ending').hidden) return;
    KEYS.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (DLG.active) {
      const ch = DLG.choices;
      if (ch) {
        const n = ch.list.length;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') { DLG.sel = (DLG.sel + n - 1) % n; UI.selChoice(); }
        if (e.code === 'ArrowDown' || e.code === 'KeyS') { DLG.sel = (DLG.sel + 1) % n; UI.selChoice(); }
        if (/^(Digit|Numpad)[1-9]$/.test(e.code)) pickChoice(+e.code.slice(-1) - 1);
      }
      if ((e.code === 'KeyF' || e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') && !e.repeat) { e.preventDefault(); dlgAdvance(); }
      return;
    }
    if (e.code === 'Escape') { UI.openMenu(); return; }
    if (e.code === 'KeyJ') { UI.openJournal(); return; }
    if (e.code === 'KeyM') { UI.openMap(); return; }
    if (e.code === 'Backquote') UI.togglePanel();
    if (SCENE.active) return;
    if (e.code === 'KeyQ') CAM.yawT -= PI / 4;
    if (e.code === 'KeyE') CAM.yawT += PI / 4;
    if ((e.code === 'KeyF' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); interact(); }
    if (e.code === 'Space' && !e.repeat) dash();
    if (/^(Digit|Numpad)[1-4]$/.test(e.code) && !e.repeat) castSpellKey(+e.code.slice(-1));
    if (e.code === 'KeyC') UI.toggleCutaway();
    if (e.code === 'Equal' || e.code === 'NumpadAdd') CAM.distT = clamp(CAM.distT * 0.88, 10, 44);
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') CAM.distT = clamp(CAM.distT * 1.12, 10, 44);
  });
  addEventListener('keyup', (e) => KEYS.delete(e.code));
  addEventListener('blur', () => KEYS.clear());
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('wheel', (e: WheelEvent) => { e.preventDefault(); if (EDITOR.active) return; CAM.distT = clamp(CAM.distT * (e.deltaY > 0 ? 1.1 : 0.9), 10, 44); }, { passive: false });
  el.addEventListener('pointerdown', (e: PointerEvent) => {
    if (EDITOR.active) return;
    el.setPointerCapture?.(e.pointerId);
    if (e.pointerType === 'mouse') {
      INPUT.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, btn: e.button, moved: 0, t: performance.now() };
    } else {
      INPUT.joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
      UI.joyShow(e.clientX, e.clientY);
    }
  });
  el.addEventListener('pointermove', (e: PointerEvent) => {
    if (EDITOR.active) return;
    if (e.pointerType === 'mouse') { INPUT.mx = e.clientX; INPUT.my = e.clientY; INPUT.mT = performance.now(); }
    const d = INPUT.drag;
    if (d && d.id === e.pointerId) {
      const dx = e.clientX - d.x; d.moved += Math.abs(dx) + Math.abs(e.clientY - d.y); d.x = e.clientX; d.y = e.clientY;
      if (d.btn === 2 || (d.btn === 0 && d.moved > 12 && e.shiftKey)) CAM.yawT -= dx * 0.006;
    }
    const j = INPUT.joy;
    if (j && j.id === e.pointerId) {
      j.x = e.clientX; j.y = e.clientY; j.moved = Math.max(j.moved, Math.hypot(j.x - j.x0, j.y - j.y0));
      const dx = j.x - j.x0, dy = j.y - j.y0, len = Math.hypot(dx, dy), m = Math.min(1, len / 55);
      INPUT.jx = len > 6 ? (dx / len) * m : 0; INPUT.jy = len > 6 ? (-dy / len) * m : 0;
      UI.joyMove(dx, dy);
    }
  });
  const up = (e: PointerEvent) => {
    if (EDITOR.active) { INPUT.drag = null; INPUT.joy = null; return; }
    const d = INPUT.drag;
    if (d && d.id === e.pointerId) {
      if (d.btn === 0 && d.moved < 8) clickAt(e.clientX, e.clientY);
      if (d.btn === 2 && d.moved < 8 && G.spells.wisp && !DLG.active && !SCENE.active) { const p = screenToGround(e.clientX, e.clientY, player.y); if (p) castSpellKey(4, p.x, p.z); }
      INPUT.drag = null;
    }
    const j = INPUT.joy;
    if (j && j.id === e.pointerId) { if (j.moved < 10 && performance.now() - j.t < 350) clickAt(e.clientX, e.clientY); INPUT.joy = null; INPUT.jx = INPUT.jy = 0; UI.joyHide(); }
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
