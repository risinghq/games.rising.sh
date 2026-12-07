import { beforeEach, expect, test } from "vitest";
import { PHYS, addCircW, addColW, gridRemove } from "../src/core/physics";
import { groundAt, pushOut } from "../src/core/terrain/ground";
import { terrainH } from "../src/core/terrain/height-cache";

beforeEach(() => {
  PHYS.cols.length = 0;
  PHYS.cgrid.clear();
});

test("a body inside a circle collider is pushed to its edge", () => {
  addCircW(0, 0, 2, 0, 3);
  const p = { x: 0.5, z: 0 };
  pushOut(p, 0.5, 0, 2);
  expect(Math.hypot(p.x, p.z)).toBeCloseTo(2.5, 5);
  expect(p.z).toBeCloseTo(0, 5);
});

test("a body inside a box collider leaves through the nearest face", () => {
  addColW(0, 0, 2, 1, 1, 0, 0, 3);
  const p = { x: 0, z: 0.4 };
  pushOut(p, 0.25, 0, 2);
  expect(p.z).toBeCloseTo(1.25, 5);
  expect(p.x).toBeCloseTo(0, 5);
});

test("a collider above the body's height is ignored", () => {
  addCircW(0, 0, 2, 5, 8);
  const p = { x: 0.5, z: 0 };
  pushOut(p, 0.5, 0, 2);
  expect(p).toEqual({ x: 0.5, z: 0 });
});

test("a removed collider no longer blocks", () => {
  const c = addCircW(0, 0, 2, 0, 3);
  gridRemove(PHYS.cgrid, c);
  const p = { x: 0.5, z: 0 };
  pushOut(p, 0.5, 0, 2);
  expect(p).toEqual({ x: 0.5, z: 0 });
});

test("a body standing on open terrain gets the terrain height", () => {
  const h = terrainH(10, 10);
  expect(Number.isFinite(h)).toBe(true);
  const g = groundAt(10, 10, h);
  expect(g.h).toBe(h);
  expect(g.under).toBe(false);
});

test("terrain height is deterministic", () => {
  expect(terrainH(-30, 12.5)).toBe(terrainH(-30, 12.5));
});
