import { beforeEach, expect, test, vi } from "vitest";
import { PHYS, addCircW } from "../src/core/physics";
import { pushOut } from "../src/core/terrain/ground";
import { capture, release } from "../src/areas/runtime/capture-lifecycle";

// world/scene builds a WebGL renderer when it loads; the capture only needs its lists.
vi.mock("../src/world/scene", async () => ({
  scene: new (await import("three")).Scene(),
  CANOPIES: [],
  NO_GRASS: [],
  PATHS: [],
}));
vi.mock("../src/chars/models/blob-shadow", () => ({ BLOB_GEO: {} }));
const { NO_GRASS } = await import("../src/world/scene");

beforeEach(() => {
  PHYS.cols.length = 0;
  PHYS.cgrid.clear();
  NO_GRASS.length = 0;
});

function build() {
  NO_GRASS.push({ x: 1, z: 1, r: 2 });
  addCircW(0, 0, 2, 0, 3);
}

test("capture returns only what the builder added", () => {
  NO_GRASS.push({ x: 9, z: 9, r: 1 });
  const cap = capture(build);
  expect(cap.err).toBeNull();
  expect(cap.nograss).toEqual([{ x: 1, z: 1, r: 2 }]);
  expect(cap.cols).toHaveLength(1);
  expect(NO_GRASS).toHaveLength(2);
});

test("release takes the captured objects out of the world", () => {
  NO_GRASS.push({ x: 9, z: 9, r: 1 });
  release(capture(build));
  expect(NO_GRASS).toEqual([{ x: 9, z: 9, r: 1 }]);
  expect(PHYS.cols).toHaveLength(0);
  const p = { x: 0.5, z: 0 };
  pushOut(p, 0.5, 0, 2);
  expect(p).toEqual({ x: 0.5, z: 0 });
});

test("a builder that throws still hands back what it added", () => {
  const cap = capture(() => {
    build();
    throw new Error("half built");
  });
  expect(cap.err).toBeInstanceOf(Error);
  expect(cap.cols).toHaveLength(1);
  release(cap);
  expect(NO_GRASS).toHaveLength(0);
});
