import { beforeEach, expect, test } from "vitest";
import * as THREE from "three";
import { KFIRES } from "../src/core/kfires";
import type { RegionKFire } from "../src/core/kfires";
import type { Building } from "../src/core/geometry/building-state";
import { UG } from "../src/under/state";
import { CUT } from "../src/systems/cutaway";
import { updateFires } from "../src/magic/fire/lit";

const HOUSE = { id: "house" } as Building;

function fire(over: Partial<RegionKFire> = {}): RegionKFire {
  const f: RegionKFire = {
    id: "f",
    kind: "hearth",
    x: 0,
    y: 0,
    z: 0,
    s: 1,
    lit: true,
    base: 1,
    mesh: new THREE.Mesh(),
    ...over,
  };
  KFIRES.push(f);
  return f;
}

beforeEach(() => {
  KFIRES.length = 0;
  UG.surfHidden = false;
  UG.ugShown = false;
  UG.dir = 0;
  CUT.b = null;
  CUT.f = 0;
  CUT.enabled = true;
});

test("an unlit fire is left alone", () => {
  const f = fire({ lit: false });
  f.mesh!.visible = false;
  updateFires(0, 1);
  expect(f.mesh!.visible).toBe(false);
  expect(f.mesh!.scale.toArray()).toEqual([1, 1, 1]);
});

test("a surface fire shows, and flickers around its base height", () => {
  const f = fire({ base: 2 });
  updateFires(0, 1);
  expect(f.mesh!.visible).toBe(true);
  const k = 1 + Math.sin(9 + 20) * 0.07 + Math.sin(13.7 + 8) * 0.05;
  expect(f.mesh!.scale.y).toBeCloseTo(k * 2);
  expect(f.mesh!.scale.x).toBe(1);
  expect(f.mesh!.scale.z).toBe(1);
});

test("a small fire is scaled down on every axis", () => {
  const f = fire({ small: true });
  updateFires(0, 0);
  expect(f.mesh!.scale.x).toBeCloseTo(0.35);
  expect(f.mesh!.scale.z).toBeCloseTo(0.35);
});

test("surface fires hide while the party is underground or going down", () => {
  const f = fire();
  UG.surfHidden = true;
  updateFires(0, 0);
  expect(f.mesh!.visible).toBe(false);
  UG.surfHidden = false;
  UG.dir = 1;
  updateFires(0, 0);
  expect(f.mesh!.visible).toBe(false);
  UG.dir = 0;
  updateFires(0, 0);
  expect(f.mesh!.visible).toBe(true);
});

test("an underground fire follows ugShown, not the surface state", () => {
  const f = fire({ ug: true });
  UG.surfHidden = true;
  updateFires(0, 0);
  expect(f.mesh!.visible).toBe(false);
  UG.ugShown = true;
  updateFires(0, 0);
  expect(f.mesh!.visible).toBe(true);
});

test("a fire above the cutaway floor of its building hides", () => {
  const up = fire({ b: HOUSE, f: 1 });
  const down = fire({ b: HOUSE, f: 0 });
  const other = fire({ b: { id: "barn" } as Building, f: 1 });
  CUT.b = HOUSE;
  CUT.f = 0;
  updateFires(0, 0);
  expect(up.mesh!.visible).toBe(false);
  expect(down.mesh!.visible).toBe(true);
  expect(other.mesh!.visible).toBe(true);
  CUT.enabled = false;
  updateFires(0, 0);
  expect(up.mesh!.visible).toBe(true);
});
