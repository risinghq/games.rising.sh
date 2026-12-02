const ui060maps = {
  // ---- maps ----------------------------------------------------------------------------------------------
  buildMap() {
    // the whole valley painted once into a canvas; the minimap and the world map draw from it
    const M = MAPR, N = 1024, PX = 2.4, cells = Math.round(M.size / PX);
    const base = document.createElement('canvas'); base.width = base.height = cells;
    const g0 = base.getContext('2d')!, img = g0.createImageData(cells, cells), D = img.data;
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
      const x = M.x0 + (i + 0.5) * PX, z = M.z0 + (j + 0.5) * PX, h = terrainH(x, z);
      let c;
      if (h < WATER_Y) c = _c1.set(0x2f5f74).lerp(_c2.set(0x5a94a8), clamp((h - WATER_Y + 1.4) / 1.4, 0, 1) * 0.6);
      else {
        const sl = Math.hypot(terrainH(x + PX, z) - terrainH(x - PX, z), terrainH(x, z + PX) - terrainH(x, z - PX)) / (2 * PX);
        c = groundColor(x, z, h, pathInfo(x, z), sl);
        c.multiplyScalar(clamp(1 + (terrainH(x - PX, z - PX) - terrainH(x + PX, z + PX)) * 0.12, 0.6, 1.3));
        if (wGloam(x, z) > 0.3) c.lerp(_c2.set(0x1a1a24), wGloam(x, z) * 0.35);
      }
      if (!inWorld(x, z)) c.multiplyScalar(0.45);
      const o = (j * cells + i) * 4;
      D[o] = clamp(Math.sqrt(c.r) * 255, 0, 255); D[o + 1] = clamp(Math.sqrt(c.g) * 255, 0, 255); D[o + 2] = clamp(Math.sqrt(c.b) * 255, 0, 255); D[o + 3] = 255;
    }
    g0.putImageData(img, 0, 0);
    const cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d')!; g.imageSmoothingEnabled = true;
    g.drawImage(base, 0, 0, N, N);
    const S = M.size / N, W = (x: number, z: number): [number, number] => [(x - M.x0) / S, (z - M.z0) / S];
    g.fillStyle = '#9a9488'; g.beginPath(); g.arc(...W(0, 0), PLAZA.r / S, 0, TAU); g.fill();
    for (const c of CANOPIES) { g.fillStyle = 'rgba(30,50,24,0.55)'; g.beginPath(); g.arc(...W(c.x, c.z), (c.r * 0.9) / S, 0, TAU); g.fill(); }
    for (const c of MAPDOTS) { g.fillStyle = c.c; g.beginPath(); g.arc(...W(c.x, c.z), c.r / S, 0, TAU); g.fill(); }
    for (const b of BUILDINGS) {
      if (!b.footprint) continue;
      g.beginPath(); b.footprint.forEach((p, i) => { const q2 = W(p[0], p[1]); if (i) g.lineTo(...q2); else g.moveTo(...q2); }); g.closePath();
      g.fillStyle = '#' + col(b.mapColor).getHexString(); g.fill();
      g.lineWidth = 2; g.strokeStyle = 'rgba(20,14,10,0.85)'; g.stroke();
    }
    UI.mapBase = cv;
    // the underground map: passages and rooms carved out of the dark
    const cu = document.createElement('canvas'); cu.width = cu.height = N;
    const gu = cu.getContext('2d')!;
    gu.fillStyle = '#17130f'; gu.fillRect(0, 0, N, N);
    const fill: Record<string, string> = { earth: '#7a6247', masonry: '#8a8274', arcane: '#6c6e80', rock: '#6a625a', crypt: '#7e8074' };
    for (const r of UGR) {
      if (!r.floor && !r.stairs) continue;
      const key = Object.keys(UGS).find((k) => UGS[k] === r.style) || 'earth';
      gu.beginPath(); r.pts.forEach((p: number[], i: number) => { const q2 = W(p[0], p[1]); if (i) gu.lineTo(q2[0], q2[1]); else gu.moveTo(q2[0], q2[1]); }); gu.closePath();
      gu.fillStyle = fill[key] || '#7a6247'; gu.fill();
    }
    gu.strokeStyle = 'rgba(10,8,6,0.9)'; gu.lineWidth = 3; gu.lineCap = 'round';
    for (const [a, b] of UGP.walls || []) { gu.beginPath(); gu.moveTo(...W(a[0], a[1])); gu.lineTo(...W(b[0], b[1])); gu.stroke(); }
    UI.mapUG = cu;
  },
  drawMap() {
    const cv = $('minimap') as HTMLCanvasElement, g = cv.getContext('2d')!, w = cv.width, R2 = w / 2, zoom = 3.4 * (w / 344);
    g.clearRect(0, 0, w, w);
    g.save();
    g.beginPath(); g.arc(R2, R2, R2, 0, TAU); g.clip();
    g.fillStyle = UG.zone ? '#17130f' : '#2a3a22'; g.fillRect(0, 0, w, w);
    g.translate(R2, R2); g.rotate(CAM.yaw); g.scale(zoom, zoom); g.translate(-player.x, -player.z);
    const base = UG.zone && UI.mapUG ? UI.mapUG : UI.mapBase;
    if (base) g.drawImage(base, MAPR.x0, MAPR.z0, MAPR.size, MAPR.size);
    if (!UG.zone) EDITOR.drawAreasOnMap(g, (x: number, z: number): [number, number] => [x, z], 1, false);
    if (!UG.zone) for (const f of KFIRES) {
      if (!(f.wayfire || f.beacon) || Math.abs(f.x - player.x) > 60 || Math.abs(f.z - player.z) > 60) continue;
      g.fillStyle = f.lit ? '#ffb04a' : '#5a5a5a'; g.beginPath(); g.arc(f.x, f.z, 1.3, 0, TAU); g.fill();
    }
    for (const c of CHARS) {
      if (c === player || !c.root.visible || c.away) continue;
      if (Math.abs(c.x - player.x) > 60 || Math.abs(c.z - player.z) > 60) continue;
      const party = PARTY.includes(c as Character);
      g.fillStyle = party ? '#9cc07a' : '#f1e6cf';
      g.beginPath(); g.arc(c.x, c.z, party ? 0.75 : 0.55, 0, TAU); g.fill();
    }
    for (const e of COMBAT.enemies) { if (!e.alive || !e.g.visible) continue; g.fillStyle = e.boss ? '#c8a0ff' : '#9a7ad8'; g.beginPath(); g.arc(e.x, e.z, e.boss ? 2.2 : 0.8, 0, TAU); g.fill(); }
    const tg = UI.trackTarget();
    if (tg && !!tg.ug === !!UG.zone) {
      const dx = tg.x - player.x, dz = tg.z - player.z, d = Math.hypot(dx, dz), lim = (R2 - 12) / zoom;
      const k = d > lim ? lim / d : 1, mx = player.x + dx * k, mz = player.z + dz * k;
      g.save(); g.translate(mx, mz); g.rotate(-CAM.yaw); g.rotate(PI / 4);
      g.fillStyle = '#ffd38a'; g.strokeStyle = '#2a1a0a'; g.lineWidth = 0.4; g.fillRect(-1.3, -1.3, 2.6, 2.6); g.strokeRect(-1.3, -1.3, 2.6, 2.6);
      g.restore();
    }
    // player arrow
    const fx = Math.sin(player.face), fz = Math.cos(player.face);
    g.fillStyle = '#f0a541'; g.strokeStyle = '#1a120a'; g.lineWidth = 0.35;
    g.beginPath(); g.moveTo(player.x + fx * 1.9, player.z + fz * 1.9); g.lineTo(player.x - fx * 1.1 + fz * 1.1, player.z - fz * 1.1 - fx * 1.1); g.lineTo(player.x - fx * 0.5, player.z - fz * 0.5); g.lineTo(player.x - fx * 1.1 - fz * 1.1, player.z - fz * 1.1 + fx * 1.1); g.closePath(); g.fill(); g.stroke();
    g.restore();
    const nx = R2 + Math.sin(CAM.yaw) * (R2 - 14), ny = R2 - Math.cos(CAM.yaw) * (R2 - 14);
    g.fillStyle = 'rgba(20,17,13,0.85)'; g.beginPath(); g.arc(nx, ny, 11 * (w / 344), 0, TAU); g.fill();
    g.fillStyle = '#ffd38a'; g.font = `700 ${14 * (w / 344)}px "Alegreya Sans SC", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny + 1);
  },
  openMap() {
    UI.closeModals(); UI.paused = true;
    $('worldmap').hidden = false;
    UI.mapHoverF = null;
    UI.drawBigMap();
  },
  travelSpots() { return KFIRES.filter((f: { wayfire?: boolean; beacon?: boolean; lit?: boolean }) => (f.wayfire || f.beacon) && f.lit); },
  canTravel() { return !SCENE.active && !DLG.active && !COMBAT.down && !UG.zone && !COMBAT.enemies.some((e: { alive: boolean; x: number; z: number }) => e.alive && Math.hypot(e.x - player.x, e.z - player.z) < 14) && !G.flags.noTravel; },
  drawBigMap() {
    const cv = $('bigmap') as HTMLCanvasElement, g = cv.getContext('2d')!, N = cv.width, M = MAPR, S = M.size / N, W = (x: number, z: number): [number, number] => [(x - M.x0) / S, (z - M.z0) / S];
    g.clearRect(0, 0, N, N);
    g.drawImage(UI.mapBase!, 0, 0, N, N);
    g.fillStyle = 'rgba(10,8,6,0.18)'; g.fillRect(0, 0, N, N);
    EDITOR.drawAreasOnMap(g, W, S, true);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [name, x, z, k] of MAP_LABELS) {
      g.font = `700 ${Math.round(28 * k)}px "Alegreya Sans SC", sans-serif`;
      g.lineWidth = 5; g.strokeStyle = 'rgba(14,10,6,0.75)'; g.strokeText(name, ...W(x, z)); g.fillStyle = '#f1e6cf'; g.fillText(name, ...W(x, z));
    }
    for (const f of KFIRES) {
      if (!(f.wayfire || f.beacon)) continue;
      const [px, pz] = W(f.x, f.z), hov = UI.mapHoverF === f;
      g.beginPath(); g.arc(px, pz, hov ? 13 : f.beacon ? 10 : 8, 0, TAU);
      g.fillStyle = f.lit ? '#ffb04a' : '#4a4640'; g.fill(); g.lineWidth = 3; g.strokeStyle = hov ? '#fff4d0' : '#1a120a'; g.stroke();
      if (f.lit) { g.beginPath(); g.arc(px, pz, hov ? 20 : 15, 0, TAU); g.strokeStyle = 'rgba(255,190,90,0.45)'; g.lineWidth = 2; g.stroke(); }
    }
    const tg = UI.trackTarget();
    if (tg) { const [tx, tz] = W(tg.x, tg.z); g.save(); g.translate(tx, tz); g.rotate(PI / 4); g.fillStyle = '#ffd38a'; g.strokeStyle = '#2a1a0a'; g.lineWidth = 3; g.fillRect(-9, -9, 18, 18); g.strokeRect(-9, -9, 18, 18); g.restore(); }
    const [pxx, pzz] = W(player.x, player.z), fx = Math.sin(player.face), fz = Math.cos(player.face);
    g.fillStyle = '#f0a541'; g.strokeStyle = '#1a120a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(pxx + fx * 16, pzz + fz * 16); g.lineTo(pxx - fx * 9 + fz * 9, pzz - fz * 9 - fx * 9); g.lineTo(pxx - fx * 4, pzz - fz * 4); g.lineTo(pxx - fx * 9 - fz * 9, pzz - fz * 9 + fx * 9); g.closePath(); g.fill(); g.stroke();
    const n = UI.travelSpots().length;
    $('mapHint').textContent = UI.mapHoverF ? (UI.mapHoverF.lit ? (UI.canTravel() ? `travel to ${UI.mapHoverF.label}` : 'you can’t travel right now') : `${UI.mapHoverF.label} · unlit`) : n > 1 ? 'click a lit wayfire to travel there' : 'kindle wayfires and beacons to travel between them';
  },
  mapPick(e: MouseEvent) {
    const cv = $('bigmap') as HTMLCanvasElement, r = cv.getBoundingClientRect(), N = cv.width, S = MAPR.size / N;
    const x = MAPR.x0 + ((e.clientX - r.left) / r.width) * N * S, z = MAPR.z0 + ((e.clientY - r.top) / r.height) * N * S;
    let best: ActorMapSpot | null = null, bd = 7;
    for (const f of KFIRES) if (f.wayfire || f.beacon) { const d = Math.hypot(f.x - x, f.z - z); if (d < bd) { bd = d; best = f; } }
    return best;
  },
  mapHover(e: MouseEvent) { const f = UI.mapPick(e); if (f !== UI.mapHoverF) { UI.mapHoverF = f; UI.drawBigMap(); } },
  mapClick(e: MouseEvent) {
    const f = UI.mapPick(e);
    if (!f || !f.lit) return;
    if (!UI.canTravel()) { UI.toast('Not now', UG.zone ? 'Find your way back up to the open sky first.' : 'Not with the gloam this close.', 'info'); return; }
    UI.closeModals();
    fastTravel(f);
  },
  saveCodeOf(json: string) { const b = new TextEncoder().encode(json); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return 'EMBERWICK-SAVE-1:' + btoa(s); },
  parseSaveCode(code: string) {
    const t = (code || '').trim();
    if (t.startsWith('{')) { try { const d = JSON.parse(t); return d && d.v === 2 && d.q ? d : null; } catch (e) { return null; } }   // a save written out as plain JSON
    const m = /EMBERWICK-SAVE-1:([A-Za-z0-9+/=\s]+)/.exec(t); if (!m) return null;
    try { const bin = atob(m[1].replace(/\s+/g, '')); const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))); return d && d.v === 2 && d.q ? d : null; } catch (e) { return null; }
  },
  openSaveCode() {
    const live = G.started === true && !CAM.intro;
    UI.closeModals(); UI.paused = live;
    if (live) saveGame(true);
    let json = null; try { json = localStorage.getItem(SAVE_KEY); } catch (e) { json = null; }
    if (!json && live) json = JSON.stringify(G);
    $('scBackup').hidden = !json;
    ($('scOut') as HTMLTextAreaElement).value = json ? UI.saveCodeOf(json) : '';
    $('scCopy').textContent = 'Copy save code';
    ($('scIn') as HTMLInputElement).value = ''; $('scMsg').textContent = '';
    $('savecode').hidden = false;
  },
  openMenu() { UI.closeModals(); UI.paused = true; $('menu').hidden = false; $('mResume').focus({ preventScroll: true }); },


};
