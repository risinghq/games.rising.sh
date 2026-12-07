import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scaffold } from "./new-game";

const root = () => mkdtempSync(join(tmpdir(), "new-game-"));

test("a scaffolded game is a workspace package the front page lists", () => {
  const r = root();
  const dir = scaffold(
    r,
    "sky-ferry",
    "Sky Ferry",
    "Carry mail between islands.",
  );
  const read = (f: string) => JSON.parse(readFileSync(join(dir, f), "utf8"));
  expect(read("package.json").name).toBe("sky-ferry");
  expect(read("game.json")).toEqual({
    name: "sky-ferry",
    title: "Sky Ferry",
    blurb: "Carry mail between islands.",
  });
});

test("a name that is not a folder-safe path is refused", () => {
  expect(() => scaffold(root(), "../evil", "T", "b")).toThrow(
    "not a folder name",
  );
  expect(() => scaffold(root(), "Sky Ferry", "T", "b")).toThrow(
    "not a folder name",
  );
});

test("an existing game is never overwritten", () => {
  const r = root();
  scaffold(r, "sky-ferry", "A", "a");
  expect(() => scaffold(r, "sky-ferry", "B", "b")).toThrow("already exists");
});
