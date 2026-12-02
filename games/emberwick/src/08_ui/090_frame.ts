const ui090frame = {
  // ---- per frame -------------------------------------------------------------------------------------------------
  update(dt: number, t: number) {
    const h = TIME.h, hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    $('clockTime').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    const dayK = clamp((h - 5.6) / 13.3, 0, 1), night = h < 5.6 || h > 18.9;
    const a = night ? (((h < 12 ? h + 24 : h) - 18.9) / 10.7) : dayK;
    const dot = $('arcDot');
    dot.setAttribute('cx', (32 - Math.cos(a * PI) * 28).toFixed(1)); dot.setAttribute('cy', (28 - Math.sin(a * PI) * 24).toFixed(1));
    dot.setAttribute('fill', night ? '#c8d8ff' : '#f0a541');
    const dl = G.ending ? 'The morning after' : h < 5 || h > 23.5 ? 'Midnight' : night ? 'Harvest Night' : 'Harvest Eve';
    { const pw = $('party').children; for (let i = 1; i < PARTY.length && i < pw.length; i++) { const gone = !!PARTY[i].away; const pi = pw[i] as HTMLElement; if (pi.hidden !== gone) pi.hidden = gone; } }
    if (UI._dl !== dl) { $('dayLabel').textContent = dl; UI._dl = dl; }
    const uz = UG.zone && UGZ[UG.zone];
    UI.regionT -= dt;
    if (UI.regionT <= 0 && !CAM.intro) {
      UI.regionT = 0.5;
      const rg = regionAt(player.x, player.z);
      if (rg && rg !== UI.region) { const prev = UI.region; UI.region = rg; if (prev && !CUT.b && !SCENE.active && !UI.areaIn) UI.showBanner(...REGION_NAMES[rg]); }
      const ar = UG.zone || EDITOR.active ? null : EmberwickAreas.API.areas.at(player.x, player.z);   // one of your own places
      if (ar !== UI.areaIn) { UI.areaIn = ar; const hdr = ar?.hdr; if (hdr && !CUT.b && !SCENE.active) UI.showBanner(hdr.name, hdr.title || 'a place of your own'); }
    }
    const rn = REGION_NAMES[UI.region || 'village'];
    const place = uz ? `<small>Underground · ${uz.sub}</small>${uz.name}` : CUT.b ? `<small>${escH(CUT.b.sub)} · ${CUT.b.floorNames[CUT.f]}</small>${escH(CUT.b.name)}`
      : UI.areaIn?.hdr ? `<small>${escH(UI.areaIn.hdr.title || 'a place of your own')}</small>${escH(UI.areaIn.hdr.name)}` : `<small>${UI.region === 'village' ? 'Outdoors' : rn[1]}</small>${rn[0]}`;
    if (place !== UI.lastPlace) { $('place').innerHTML = place; UI.lastPlace = place; }
    if (UI.bannerT > 0) { UI.bannerT -= dt; if (UI.bannerT <= 0) $('banner').classList.remove('show'); }
    // the interaction prompt
    const pr = $('prompt'), it = INTERACT.cur;
    if (it && !DLG.active && !SCENE.active && !CAM.intro && !COMBAT.down) {
      pr.hidden = false;
      if (UI._pv !== it.verb) { $('promptVerb').textContent = it.verb ?? ''; UI._pv = it.verb; }
      if (UI._pn !== it.name) { $('promptName').textContent = it.name; UI._pn = it.name; }
      if (UI._pt !== (it.title || '')) { $('promptTitle').textContent = it.title || ''; UI._pt = it.title || ''; }
    } else pr.hidden = true;
    // typewriter
    const ty = UI.dlgTyping;
    if (ty) { ty.acc += dt * 72; const n = Math.min(ty.text.length, Math.floor(ty.acc)); ty.el.textContent = ty.text.slice(0, n); if (n >= ty.text.length) UI.dlgTyping = null; }
    // toasts
    for (let i = UI.toasts.length - 1; i >= 0; i--) {
      const tt = UI.toasts[i]; tt.t -= dt;
      if (tt.t < 0.5 && !tt.out) { tt.out = true; tt.el.classList.add('out'); }
      if (tt.t <= 0) { tt.el.remove(); UI.toasts.splice(i, 1); }
    }
    // bubbles (projected above heads, nudged apart when they overlap)
    const r = renderer.domElement.getBoundingClientRect();
    UI.bubbles = UI.bubbles.filter((b: { c: ActorEntity; el: HTMLElement; t: number; off?: boolean; sx?: number; sy?: number; w?: number; h?: number }) => {
      b.t -= dt;
      if (b.t <= 0 || !b.c.root.visible) { b.el.remove(); return false; }
      const p = b.c.head(_pv).add(UPV).project(camera);
      b.off = p.z > 1;
      b.sx = (p.x * 0.5 + 0.5) * r.width; b.sy = (-p.y * 0.5 + 0.5) * r.height - 4;
      b.w = b.el.offsetWidth || 160; b.h = b.el.offsetHeight || 30;
      return true;
    });
    const vis = UI.bubbles.filter((b: { off?: boolean }) => !b.off).sort((a2: { sy?: number }, b: { sy?: number }) => b.sy! - a2.sy!);
    for (let i = 0; i < vis.length; i++) for (let j = 0; j < i; j++) {
      const a2 = vis[i], o = vis[j];
      if (Math.abs(a2.sx! - o.sx!) < (a2.w! + o.w!) / 2 + 6 && a2.sy! > o.sy! - o.h! - 8) a2.sy = o.sy! - o.h! - 8;
    }
    for (const b of UI.bubbles) {
      b.el.style.opacity = String(b.off || DLG.active ? 0 : (b.t < 0.4 ? b.t / 0.4 : 1));
      b.el.style.left = clamp(b.sx!, b.w! / 2 + 8, r.width - b.w! / 2 - 8).toFixed(1) + 'px'; b.el.style.top = Math.max(b.sy!, b.h! + 8).toFixed(1) + 'px';
    }
    // the way to the objective: a small arrow beside the player
    const tg = UI.trackTarget(), pe = $('pointer');
    if (tg && !DLG.active && !SCENE.active && !!tg.ug === !!UG.zone && Math.hypot(tg.x - player.x, tg.z - player.z) > 9) {
      _pv.set(player.x, player.smoothY + 0.9, player.z).project(camera);
      const sx = (_pv.x * 0.5 + 0.5) * r.width, sy = (-_pv.y * 0.5 + 0.5) * r.height;
      _pv2.set(player.x + (tg.x - player.x) * 0.01, player.smoothY + 0.9, player.z + (tg.z - player.z) * 0.01).project(camera);
      const ex = (_pv2.x * 0.5 + 0.5) * r.width - sx, ey = (-_pv2.y * 0.5 + 0.5) * r.height - sy, ang = Math.atan2(ey, ex);
      pe.style.display = 'block';
      pe.style.left = (sx + Math.cos(ang) * 46).toFixed(1) + 'px'; pe.style.top = (sy + Math.sin(ang) * 46).toFixed(1) + 'px';
      pe.style.transform = `rotate(${ang.toFixed(3)}rad)`;
      $('trackDist').textContent = `${Math.round(Math.hypot(tg.x - player.x, tg.z - player.z))} m`;
    } else { pe.style.display = 'none'; $('trackDist').textContent = tg && !!tg.ug !== !!UG.zone ? (tg.ug ? 'below ground' : 'up on the surface') : ''; }
    // warmth & hurt
    if (UI.warmEl) {
      const k = (player.warmth ?? 10) / (player.warmthMax ?? 10);
      (UI.warmEl.firstElementChild as HTMLElement).style.width = (k * 100).toFixed(1) + '%';
      UI.warmEl.classList.toggle('cold', k < 0.4);
    }
    $('frost').style.opacity = clamp(COMBAT.hurtFx * 0.9 + (1 - (player.warmth ?? 10) / (player.warmthMax ?? 10)) * 0.55, 0, 1).toFixed(2);
    if (COMBAT.boss && COMBAT.boss.alive && Math.hypot(COMBAT.boss.x - player.x, COMBAT.boss.z - player.z) < 45) UI.boss(true, COMBAT.boss.hp / COMBAT.boss.hpMax); else if (!$('bossbar').hidden) UI.boss(false);
    UI.updateSpellbar();
    // idle party chatter
    UI.idle = (UI.idle || 0) + (player.speed < 0.2 && !DLG.active && !SCENE.active && !CAM.intro ? dt : -UI.idle);
    if (UI.idle > 16) { UI.idle = -22; const c = PARTY[1 + Math.floor(R() * 2)]; const pool = idleLines(c); if (pool.length) UI.bubble(c, pick(pool), 3.8); }
    UI.mapT = (UI.mapT || 0) - dt;
    if (UI.mapT <= 0 && !(window as { __hold?: boolean }).__hold) { UI.mapT = 1 / 20; UI.drawMap(); }
    if (!$('panel').hidden) UI.updateStats(dt);
  },
  updateStats(dt: number) {
    UI.statT = (UI.statT || 0) - dt;
    if (UI.statT > 0) return;
    UI.statT = 0.25;
    const info = renderer.info.render, lit = pool.filter((l: THREE.PointLight) => l.intensity > 0.05).length;
    const zone = UG.zone ? `under: ${UG.zone}` : CUT.b ? `${CUT.b.id}/${CUT.f}` : 'outdoors';
    const rows = [
      ['frame', `${FPS.ms.toFixed(1)} ms · ${Math.round(1000 / FPS.ms)} fps`], ['resolution', `${renderer.getPixelRatio().toFixed(2)}× dpr`],
      ['draw calls', info.calls], ['triangles', (info.triangles / 1000).toFixed(0) + 'k'],
      ['point lights', `${lit} / ${pool.length} of ${emitters.length}`], ['zone', zone], ['main quest', q('main')],
      ['gloam', COMBAT.enemies.filter((e: { alive: boolean }) => e.alive).length], ['particles', PS.n.n + PS.a.n], ['pos', `${player.x.toFixed(1)}, ${player.z.toFixed(1)}`],
    ];
    $('stats').innerHTML = rows.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('');
  },
};
