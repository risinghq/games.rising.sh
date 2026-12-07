// ---- area registry: reading an area's text into objects, keys and handles ---------------------------------------------------------
import type { EditorArea, EditorHandle, EditorObject } from "../../types.js";
import { registeredKind } from "../../catalogue/kinds.js";
import { slug } from "../../catalogue/ground.js";
import type { aparse } from "../../text/read/parse.js";

const AREA_DEFAULT_HEADER = {
    name: "Unnamed place",
    x: 0,
    z: 0,
    r: 24,
    title: "",
  },
  AREA_MISSING_HEADER_MESSAGE =
    'The text should begin with an area line, like: area "Name" at 0, 0 radius 24',
  AREA_SECOND_AREA_MESSAGE =
    "A second area starts here, and nothing from here on is built. Each area has its own text: make a new area, or use Import to add several at once.";

type AreaParse = ReturnType<typeof aparse>;

// Copies the parse into the area, keeping the old header when the text lost its area line.
export function applyParse(area: EditorArea, parsed: AreaParse) {
  if (parsed.hdr) area.hdr = parsed.hdr;
  else if (!area.hdr) area.hdr = { ...AREA_DEFAULT_HEADER };
  area.objs = parsed.objs;
  area.errs = parsed.errs.slice();
  if (!parsed.hdr)
    area.errs.unshift({
      line: 0,
      c0: 0,
      c1: 0,
      msg: AREA_MISSING_HEADER_MESSAGE,
      warn: true,
    });
  if (parsed.more.length) {
    area.errs.push({
      line: parsed.more[0]!.line0,
      c0: 0,
      c1: 4,
      msg: AREA_SECOND_AREA_MESSAGE,
    });
  }
}

// An object's key is its name, or its kind; repeats and unnamed objects get a count. Keys make the ids of fires and folk.
export function assignObjectKeys(objects: EditorObject[]) {
  const seen: Record<string, number> = {};
  for (const object of objects) {
    const base = (object.name && slug(object.name)) || object.kind;
    seen[base] = (seen[base] || 0) + 1;
    object.key =
      seen[base] > 1 || !object.name ? `${base}-${seen[base]}` : base;
  }
}

// Two objects with the same signature build the same world, so an edit that leaves it alone keeps its handle.
function handleSignature(area: EditorArea, object: EditorObject): string {
  const header = area.hdr!,
    unnamedWayfireOwner =
      object.kind === "wayfire" && !object.name ? header.name : "";
  return JSON.stringify([
    object.kind,
    object.variant,
    object.name,
    object.p,
    object.key,
    header.x,
    header.z,
    area.id,
    unnamedWayfireOwner,
  ]);
}

function groupHandlesBySignature(
  handles: EditorHandle[],
): Map<string, EditorHandle[]> {
  const groups = new Map<string, EditorHandle[]>();
  for (const handle of handles) {
    const group = groups.get(handle.sig);
    if (group) group.push(handle);
    else groups.set(handle.sig, [handle]);
  }
  return groups;
}

function newEditorHandle(
  area: EditorArea,
  object: EditorObject,
  sig: string,
): EditorHandle {
  return {
    area,
    obj: object,
    sig,
    fid: `a:${area.id}:${object.key}`,
    group: null,
    cap: null,
    gcap: null,
    veg: [],
    pads: [],
    paths: [],
    plants: new Map(),
    gb: null,
    grassB: null,
    bb: null,
  };
}

// Pairs each object with an old handle of the same signature; the rest are new, and the unpaired old handles are left over.
export function matchHandles(area: EditorArea) {
  const unclaimed = groupHandlesBySignature(area.handles),
    kept: EditorHandle[] = [],
    fresh: EditorHandle[] = [];
  for (const object of area.objs) {
    const sig = handleSignature(area, object),
      reusable = unclaimed.get(sig)?.shift();
    if (reusable) {
      reusable.obj = object;
      kept.push(reusable);
    } else {
      const handle = newEditorHandle(area, object, sig);
      kept.push(handle);
      fresh.push(handle);
    }
  }
  return { kept, fresh, leftover: [...unclaimed.values()].flat() };
}

export function byBuildOrder(a: EditorHandle, b: EditorHandle): number {
  return registeredKind(a.obj.kind).order - registeredKind(b.obj.kind).order;
}
