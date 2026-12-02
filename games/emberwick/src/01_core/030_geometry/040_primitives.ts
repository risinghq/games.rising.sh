// Primitive constructors emit cached geometry in the builder's current frame.
function box(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: THREE.ColorRepresentation,
  pat = 0,
  o: CoreEmitOpts = {},
): void {
  emit(boxSrc(w, h, d), placeL(x, y, z, o), c, pat, o);
}

function cyl(
  x: number,
  y: number,
  z: number,
  rt: number,
  rb: number,
  h: number,
  seg: number,
  c: THREE.ColorRepresentation,
  pat = 0,
  o: CoreEmitOpts & { open?: boolean; smooth?: boolean; r0?: number } = {},
): void {
  const source = geoSrc(
    `c${rt},${rb},${h},${seg},${o.open ? 1 : 0},${o.smooth ? 1 : 0},${o.r0 || 0}`,
    () => {
      const geometry = new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open);
      geometry.translate(0, h / 2, 0);
      if (o.r0) geometry.rotateY(o.r0);
      return geometry;
    },
    !o.smooth,
  );
  emit(source, placeL(x, y, z, o), c, pat, o);
}

function sph(
  x: number,
  y: number,
  z: number,
  r: number,
  c: THREE.ColorRepresentation,
  pat = 0,
  o: CoreEmitOpts & { det?: number; jit?: number; smooth?: boolean } = {},
): void {
  const detail = o.det ?? 1;
  const source = geoSrc(
    `s${r},${detail},${o.jit || 0},${o.smooth ? 1 : 0}`,
    () => {
      const geometry = new THREE.IcosahedronGeometry(r, detail);
      if (o.jit) jitterGeo(geometry, o.jit * r);
      return geometry;
    },
    !o.smooth,
  );
  emit(source, placeL(x, y, z, o), c, pat, o);
}

function ball(
  x: number,
  y: number,
  z: number,
  r: number,
  c: THREE.ColorRepresentation,
  pat = 0,
  o: CoreEmitOpts & { ws?: number; hs?: number } = {},
): void {
  const widthSegments = o.ws || 10;
  const heightSegments = o.hs || 7;
  const source = geoSrc(
    `u${r},${widthSegments},${heightSegments}`,
    () => new THREE.SphereGeometry(r, widthSegments, heightSegments),
    false,
  );
  emit(source, placeL(x, y, z, o), c, pat, o);
}

function lathe(
  x: number,
  y: number,
  z: number,
  pts: CoreVec2[],
  seg: number,
  c: THREE.ColorRepresentation,
  pat = 0,
  o: CoreEmitOpts & { smooth?: boolean } = {},
): void {
  const key =
    "l" +
    pts.map((point) => point[0].toFixed(3) + ":" + point[1].toFixed(3)).join(";") +
    "|" +
    seg +
    (o.smooth ? "s" : "");
  const source = geoSrc(
    key,
    () =>
      new THREE.LatheGeometry(
        pts.map((point) => new THREE.Vector2(point[0], point[1])),
        seg,
      ),
    !o.smooth,
  );
  emit(source, placeL(x, y, z, o), c, pat, o);
}

function torus(
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
  rs: number,
  ts: number,
  c: THREE.ColorRepresentation,
  pat = 0,
  o: CoreEmitOpts & { arc?: number } = {},
): void {
  const source = geoSrc(
    `t${r},${t},${rs},${ts},${o.arc || TAU}`,
    () => new THREE.TorusGeometry(r, t, rs, ts, o.arc || TAU),
    true,
  );
  emit(source, placeL(x, y, z, o), c, pat, o);
}

function pumpkinSrc(radius: number): CoreGeoSrc {
  return geoSrc(
    "pk" + radius,
    () => {
      const geometry = new THREE.SphereGeometry(radius, 16, 9);
      const positions = geometry.getAttribute("position");
      const vertex = new V3();
      for (let i = 0; i < positions.count; i++) {
        vertex.fromBufferAttribute(positions, i);
        const angle = Math.atan2(vertex.z, vertex.x);
        const scale = 1 + 0.09 * Math.cos(angle * 8);
        positions.setXYZ(i, vertex.x * scale, vertex.y * 0.72, vertex.z * scale);
      }
      geometry.translate(0, radius * 0.72, 0);
      geometry.computeVertexNormals();
      return geometry;
    },
    false,
  );
}

function pumpkin(
  x: number,
  y: number,
  z: number,
  r: number,
  c: THREE.ColorRepresentation = 0xd8661c,
  o: CoreEmitOpts = {},
): void {
  const groundY = y + gy(x, z);
  emit(pumpkinSrc(r), placeL(x, groundY, z, o), c, PAT.NOISE, o);
  cyl(x, groundY + r * 1.4, z, r * 0.07, r * 0.1, r * 0.3, 5, 0x5a4a1e, 0, { rz: 0.25 });
}

function gableSrc(width: number, height: number, thickness: number): CoreGeoSrc {
  return geoSrc(
    `g${width},${height},${thickness}`,
    () => {
      const shape = new THREE.Shape();
      shape.moveTo(-width / 2, 0);
      shape.lineTo(width / 2, 0);
      shape.lineTo(0, height);
      shape.lineTo(-width / 2, 0);
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
      geometry.translate(0, 0, -thickness / 2);
      geometry.rotateY(PI / 2);
      return geometry;
    },
    true,
  );
}

function gable(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  t: number,
  c: THREE.ColorRepresentation,
  pat = 0,
  o: CoreEmitOpts = {},
): void {
  emit(gableSrc(w, h, t), placeL(x, y, z, o), c, pat, o);
}

function slab(
  pts: CoreVec2[],
  holes: CoreVec2[][] | null | undefined,
  y: number,
  t: number,
  c: THREE.ColorRepresentation,
  pat = 0,
  o: CoreEmitOpts = {},
): void {
  const shape = new THREE.Shape(pts.map((point) => new THREE.Vector2(point[0], -point[1])));
  for (const hole of holes || [])
    shape.holes.push(new THREE.Path(hole.map((point) => new THREE.Vector2(point[0], -point[1]))));
  let geometry: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, {
    depth: t,
    bevelEnabled: false,
  });
  geometry.rotateX(-PI / 2);
  geometry.translate(0, y, 0);
  if (geometry.index) geometry = geometry.toNonIndexed();
  geometry.computeVertexNormals();
  emit(geoArrays(geometry), null, c, pat, o);
}

function tris(verts: number[], c: THREE.ColorRepresentation, pat = 0, o: CoreEmitOpts = {}): void {
  const vertexCount = verts.length / 3;
  const normals = new Float32Array(verts.length);
  const a = new V3();
  const b = new V3();
  const d = new V3();
  for (let i = 0; i < vertexCount; i += 3) {
    a.fromArray(verts, i * 3);
    b.fromArray(verts, i * 3 + 3);
    d.fromArray(verts, i * 3 + 6);
    b.sub(a);
    d.sub(a);
    b.cross(d).normalize();
    for (let vertex = 0; vertex < 3; vertex++) normals.set([b.x, b.y, b.z], (i + vertex) * 3);
  }
  const minimum: CoreVec3 = [1e9, 1e9, 1e9];
  const maximum: CoreVec3 = [-1e9, -1e9, -1e9];
  for (let vertex = 0; vertex < vertexCount; vertex++) {
    for (let axis = 0; axis < 3; axis++) {
      minimum[axis] = Math.min(minimum[axis], verts[vertex * 3 + axis]);
      maximum[axis] = Math.max(maximum[axis], verts[vertex * 3 + axis]);
    }
  }
  emit({ pos: verts, nor: normals, n: vertexCount, min: minimum, max: maximum }, null, c, pat, o);
}

function quad(
  a: CoreVec3,
  b: CoreVec3,
  c2: CoreVec3,
  d: CoreVec3,
  c: THREE.ColorRepresentation,
  pat = 0,
  o: CoreEmitOpts = {},
): void {
  tris([...a, ...b, ...c2, ...a, ...c2, ...d], c, pat, o);
}
