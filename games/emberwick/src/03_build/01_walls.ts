function buildWall(L: number, y0: number, y1: number, t: number, openings: GeomOpening[], st: GeomWallStyle, grp: FadeGroup, o: GeomBuildOptions = {}) {
  const ops= openings.slice().sort((a, b) => a.x - b.x);
  B.to(grp.batch);
  const H= y1 - y0;
  const piece= (xa: number, xb: number, ya: number, yb: number) => {
    const w= xb - xa, cx = (xa + xb) / 2, h = yb - ya;
    if (w < 0.005 || h < 0.005) return;
    if (o.interior) { box(cx, ya, 0, w, h - 0.02, t, st.int, st.intPat); }
    else {
      box(cx, ya, t / 4, w, h - 0.02, t / 2, st.ext, st.extPat, { ao: 0.18 });
      box(cx, ya, -t / 4, w, h - 0.02, t / 2, st.int, st.intPat);
    }
    if (Math.abs(yb - y1) < 0.01) box(cx, yb - 0.02, 0, w, 0.02, t, 0x2b2119, 0);  // dark section cap on wall tops
  };
  const segs= [];
  let cur= -L / 2;
  for (const op of ops) { const a= op.x - op.w / 2; if (a > cur + 0.002) segs.push([cur, a]); cur = op.x + op.w / 2; }
  if (cur < L / 2 - 0.002) segs.push([cur, L / 2]);
  for (const [a, b] of segs) { piece(a, b, y0, y1); colBox((a + b) / 2, 0, b - a, t, y0, y1); }
  const tz= t / 2 + 0.025, tc = st.timber;
  for (const op of ops) {
    const a= op.x - op.w / 2, b = op.x + op.w / 2;
    const ob= y0 + op.b, ot = Math.min(y1, ob + op.h);
    if (op.type === 'open') {
      if (ot < y1 - 0.01) piece(a, b, ot, y1);
      continue;
    }
    if (ob > y0 + 0.001) piece(a, b, y0, ob);
    if (ot < y1 - 0.001) piece(a, b, ot, y1);
    if (op.type === 'window') colBox(op.x, 0, op.w, t, y0, y1);
    // frame / trim around the opening (both faces)
    const fc= op.frame ?? st.trim ?? WOOD.dark, fw = 0.09;
    for (const s of [-1, 1]) box(op.x + s * (op.w / 2 + fw / 2 - 0.02), ob - (op.type === 'door' ? 0 : 0.05), 0, fw, ot - ob + (op.type === 'door' ? 0.08 : 0.12), t + 0.08, fc, PAT.PLANK);
    box(op.x, ot - 0.02, 0, op.w + 0.14, 0.12, t + 0.1, fc, PAT.PLANK);
    if (op.type === 'window') {
      box(op.x, ob - 0.08, 0.04, op.w + 0.22, 0.08, t + 0.18, st.sill ?? shade(fc, 1.1), PAT.PLANK);
      // mullions
      box(op.x, ob, 0, 0.05, ot - ob, 0.06, fc);
      if (op.h > 0.9) box(op.x, ob + (ot - ob) * 0.55, 0, op.w, 0.05, 0.06, fc);
      // glass
      const gb= grp.glass();
      const kind= op.glass || 'lead';
      box(op.x, ob, 0, op.w, ot - ob, 0.02, kind === 'stained' ? 0xffffff : 0xb9d3dc, kind === 'stained' ? PAT.STAINED : PAT.LEAD,
        { to: gb, uv: kind === 'stained' ? 2 : 1, em: kind === 'stained' ? -1.6 : -1.1, occ: 1 });
      if (op.shutters) for (const s of [-1, 1]) {
        B.push(op.x + s * (op.w / 2 + 0.02), ob, t / 2 + 0.02, s * -0.35);
        box(s * (op.w / 4 + 0.02), 0, 0.03, op.w / 2 + 0.04, ot - ob, 0.04, op.shutters, PAT.PLANK);
        box(s * (op.w / 4 + 0.02), (ot - ob) * 0.25, 0.055, op.w / 2 - 0.06, 0.05, 0.02, shade(op.shutters, 0.7));
        box(s * (op.w / 4 + 0.02), (ot - ob) * 0.7, 0.055, op.w / 2 - 0.06, 0.05, 0.02, shade(op.shutters, 0.7));
        B.pop();
      }
      if (op.flowers) flowerBox(op.x, ob - 0.3, t / 2 + 0.12, 0, op.w + 0.1);
    }
    if (op.type === 'door') {
      const dh= ot - ob, dw = op.w;
      const base= B.m.clone().multiply(new THREE.Matrix4().makeTranslation(op.x - dw / 2 + 0.02, ob, 0));
      const db= new Batch();
      withLocal(() => {
        B.to(db);
        const dc= op.color ?? WOOD.red;
        box(dw / 2 - 0.02, 0, 0, dw - 0.06, dh - 0.03, 0.07, dc, PAT.PLANK, { occ: 1 });
        for (const yy of [0.25, dh - 0.45]) box(dw / 2 - 0.02, yy, 0.045, dw - 0.16, 0.08, 0.02, MET.iron, PAT.METAL);
        box(dw - 0.2, dh * 0.47, 0.06, 0.05, 0.12, 0.04, MET.brass, PAT.METAL);
        box(dw - 0.2, dh * 0.47, -0.06, 0.05, 0.12, 0.04, MET.brass, PAT.METAL);
      });
      const mesh= new THREE.Mesh(db.toGeometry(), grp.mat);
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(base);
      grp.extra.push(mesh);
      const c= B.wp(op.x, ob, 0);
      DOORS.push({ mesh, base, ang: 0, target: 0, x: c.x, y: c.y, z: c.z, open: op.openAng ?? 1.75, grp });
    }
  }
  // exterior timber framing
  if (tc && !o.interior) {
    const yb= y0 + (st.plinth && o.ground ? st.plinth.h : 0.0);
    box(0, yb, tz, L, 0.14, 0.05, tc, PAT.PLANK);
    box(0, y1 - 0.16, tz, L, 0.16, 0.05, tc, PAT.PLANK);
    const posts= new Set([-L / 2 + 0.07, L / 2 - 0.07]);
    for (const op of ops) { if (op.type !== 'open') { posts.add(op.x - op.w / 2 - 0.07); posts.add(op.x + op.w / 2 + 0.07); } }
    for (const [a, b] of segs) {
      const w= b - a;
      const n= Math.floor(w / 1.4);
      for (let k= 1; k <= n; k++) posts.add(a + (k * w) / (n + 1));
      if (w > 1.2 && w < 3.2 && !o.noBraces) {
        const len= Math.hypot(w * 0.5, y1 - yb - 0.3);
        const ang= Math.atan2(y1 - yb - 0.3, w * 0.5);
        box(a + w * 0.25, (yb + 0.14 + y1 - 0.16) / 2 - 0.03, tz, len * 0.92, 0.1, 0.05, tc, PAT.PLANK, { rz: ang * 0.97 });
        box(b - w * 0.25, (yb + 0.14 + y1 - 0.16) / 2 - 0.03, tz, len * 0.92, 0.1, 0.05, tc, PAT.PLANK, { rz: -ang * 0.97 });
      }
    }
    for (const op of ops) if (op.type === 'window') box(op.x, y0 + op.b - 0.2, tz, op.w + 0.3, 0.1, 0.05, tc, PAT.PLANK);
    for (const px of posts) if (px > -L / 2 - 0.01 && px < L / 2 + 0.01) box(px, yb, tz, 0.13, y1 - yb, 0.05, tc, PAT.PLANK);
  }
  if (st.plinth && o.ground) {
    let c2= -L / 2;
    const doorOps= ops.filter((op) => op.type === 'door' || op.type === 'open');
    for (const op of doorOps) { const a= op.x - op.w / 2; if (a > c2) box((c2 + a) / 2, y0 - 0.05, t / 2 + 0.03, a - c2, st.plinth.h + 0.05, 0.1, st.plinth.c, st.plinth.pat ?? PAT.STONE, { uv: 0 }); c2 = op.x + op.w / 2; }
    if (c2 < L / 2) box((c2 + L / 2) / 2, y0 - 0.05, t / 2 + 0.03, L / 2 - c2, st.plinth.h + 0.05, 0.1, st.plinth.c, st.plinth.pat ?? PAT.STONE);
  }
  if (st.wainscot && o.ground !== undefined) {
    let c2= -L / 2;
    const yl= y0 + (o.floorY ?? 0);
    for (const op of ops.filter((op) => op.type === 'door' || op.type === 'open')) { const a= op.x - op.w / 2; if (a > c2) box((c2 + a) / 2, yl, -t / 2 - 0.015, a - c2, 0.95, 0.03, st.wainscot, PAT.PLANK); c2 = op.x + op.w / 2; }
    if (c2 < L / 2) box((c2 + L / 2) / 2, yl, -t / 2 - 0.015, L / 2 - c2, 0.95, 0.03, st.wainscot, PAT.PLANK);
  }
}

// straight staircase rising along local +z (bottom at -len/2), open on 'side' ('L','R','both','none')
