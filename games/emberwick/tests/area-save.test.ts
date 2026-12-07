import { beforeEach, expect, test } from "vitest";
import {
  newEditorArea,
  readSavedAreas,
  writeAreasNow,
} from "../src/areas/runtime/area-registry/storage";
import { AREA_KEY } from "../src/areas/types";

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  Object.assign(globalThis, {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    },
  });
});

function areas(list = [newEditorArea("a1", "hut\n"), newEditorArea("a2", "")]) {
  return { next: 3, cur: "a2", list, saveErr: null as unknown };
}

test("saved areas read back with their ids, text and counters", () => {
  const a = areas();
  writeAreasNow(a);
  expect(readSavedAreas()).toEqual({
    next: 3,
    cur: "a2",
    areas: [
      { id: "a1", text: "hut\n" },
      { id: "a2", text: "" },
    ],
  });
  expect(a.saveErr).toBeNull();
});

test("nothing saved reads as null", () => {
  expect(readSavedAreas()).toBeNull();
});

test("a broken save reads as null instead of throwing", () => {
  store.set(AREA_KEY, "{not json");
  expect(readSavedAreas()).toBeNull();
});

test("entries without text are dropped and bad counters ignored", () => {
  store.set(
    AREA_KEY,
    JSON.stringify({
      next: "x",
      areas: [{ id: "a1" }, { id: "a2", text: "t" }],
    }),
  );
  expect(readSavedAreas()).toEqual({
    next: undefined,
    cur: undefined,
    areas: [{ id: "a2", text: "t" }],
  });
});

test("a full store is reported on the areas, not thrown", () => {
  Object.assign(globalThis, {
    localStorage: {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    },
  });
  const a = areas();
  writeAreasNow(a);
  expect(a.saveErr).toBeInstanceOf(Error);
});
