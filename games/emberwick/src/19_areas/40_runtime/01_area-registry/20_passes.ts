// ---- area registry: resolving, ground pass and build pass ---------------------------------------------------------------------
const AREA_PICK_BOUNDS_PAD = 0.5,
  AREA_PATH_BOUNDS_PAD = 1,
  AREA_GRASS_CLEAR_PAD = 1;

// An object's place in the world: its text position moved by the area's header, and where it stands on the ground.
function resolveHandle(handle: EditorHandle): EditorResolved {
  const object = handle.obj,
    kind = AK[object.kind],
    header = handle.area.hdr!,
    rot = object.p.rot || 0,
    resolved: EditorResolved = {
      K: kind,
      P: aprops(object),
      name: object.name,
      variant: object.variant || kind.def || kind.name,
      rot,
      ry: rot * DEG,
      s: object.p.scale ?? (kind.scale?.def as number | undefined) ?? 1,
      lift: object.p.y || 0,
      x: 0,
      z: 0,
      t: 0,
      y: 0,
    };
  if (kind.multi) {
    const points = (object.p.points || []) as EditorPoint[];
    resolved.pts = points.map(([x, z]) => [header.x + x, header.z + z]);
    [resolved.x, resolved.z] = resolved.pts[0];
  } else {
    resolved.x = header.x + object.p.at![0];
    resolved.z = header.z + object.p.at![1];
  }
  resolved.t = terrainH(resolved.x, resolved.z);
  resolved.y =
    kind.lift || !kind.multi ? ystand(resolved.x, resolved.z, resolved.lift) : resolved.t;
  return resolved;
}

// Runs `body` with the seeded random stream for `seed`, so the same object is always drawn the same way.
function withSeededRandom<T>(seed: string, body: () => T): T {
  const outer = R;
  R = makeRng(hashStr(seed));
  try {
    return body();
  } finally {
    R = outer;
  }
}

function runGroundPass(handle: EditorHandle) {
  const kind = AK[handle.obj.kind];
  handle.gcap = withSeededRandom(handle.fid + ":g", () =>
    capture(() => {
      const resolved = AREAS.resolve(handle);
      if (kind.ground) kind.ground(handle, resolved);
      if (kind.clearGrass) {
        NO_GRASS.push({ x: resolved.x, z: resolved.z, r: kind.clearGrass });
        handle.grassB = boundsAround(
          resolved.x,
          resolved.z,
          kind.clearGrass + AREA_GRASS_CLEAR_PAD,
        );
      }
    }),
  );
  if (handle.gcap.err) {
    console.error("area ground", handle.obj.kind, handle.gcap.err);
    handle.err = errorMessage(handle.gcap.err);
  }
}

// Points the global geometry builder at `batch` and resets everything a builder may leave set.
function beginAreaBuilder(batch: Batch) {
  B.reset();
  B.to(batch);
  B.occ = 1;
  B.ground = -1;
  B.sway = 0;
  B.em = 0;
  B.ud = UD0;
  CTX.b = null;
  CTX.f = 0;
  CTX.grp = null;
  CTX.ug = false;
  CTX.zone = null;
}

function endAreaBuilder() {
  B.reset();
  B.to(null);
  B.ground = -1;
  CTX.b = null;
  CTX.f = 0;
  CTX.grp = null;
}

function runBuildPass(handle: EditorHandle, batch: Batch): EditorResolved | undefined {
  const kind = AK[handle.obj.kind];
  let resolved: EditorResolved | undefined;
  withSeededRandom(handle.fid, () => {
    handle.cap = capture(() => {
      resolved = AREAS.resolve(handle);
      handle.o = resolved;
      beginAreaBuilder(batch);
      if (kind.build) kind.build(handle, resolved);
      B.reset();
      if (kind.after) kind.after(handle, resolved);
    });
  });
  endAreaBuilder();
  return resolved;
}

// What the builders made becomes scene content: merged geometry, building pieces, live flames, instanced plants, folk.
function attachBuiltContent(handle: EditorHandle, batch: Batch) {
  const group = handle.group!,
    captured = handle.cap!;
  if (batch.count) {
    const mesh = new THREE.Mesh(batch.toGeometry(), AREAS.mat!);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  for (const fade of captured.fades) {
    fade.build(group);
    for (const extra of fade.extra) group.add(extra);
  }
  for (const fire of captured.kfires) {
    fireVisual(fire, group);
    if (fire.e) captured.emitters.push(fire.e);
    if (fire.src) captured.fires.push(fire.src);
  }
  flushPlants(handle);
  for (const char of captured.chars) if (char.root.parent !== group) group.add(char.root);
  for (const animal of captured.animals) if (animal.root.parent !== group) group.add(animal.root);
}

// Where the object is, for picking, outlines and rebuilding.
function recordHandleBounds(handle: EditorHandle, resolved: EditorResolved) {
  const kind = AK[handle.obj.kind],
    pickRadius = kind.pickR ? kind.pickR(resolved.P) : kind.r,
    box = new THREE.Box3().setFromObject(handle.group!);
  handle.anchor = { x: resolved.x, y: resolved.y, z: resolved.z, r: pickRadius };
  let bounds: EditorBounds | null = boundsAround(
    resolved.x,
    resolved.z,
    pickRadius + AREA_PICK_BOUNDS_PAD,
  );
  if (resolved.pts) bounds = bUnion(bounds, boundsPts(resolved.pts, AREA_PATH_BOUNDS_PAD));
  if (!box.isEmpty())
    bounds = bUnion(bounds, { x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z });
  handle.bb = bounds;
}

function runFullBuild(handle: EditorHandle) {
  handle.group = new THREE.Group();
  handle.group.userData.h = handle;
  AREAS.root!.add(handle.group);
  const batch = new Batch(),
    resolved = runBuildPass(handle, batch),
    captured = handle.cap!;
  handle.err = captured.err ? errorMessage(captured.err) : null;
  if (captured.err) console.error("area build", handle.obj.kind, captured.err);
  attachBuiltContent(handle, batch);
  if (resolved) recordHandleBounds(handle, resolved);
}
