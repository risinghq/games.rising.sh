import { describe, expect, it } from "vitest";
import { createRenderer, pixelRatioFor } from "../src/index";

describe("pixelRatioFor", () => {
  it("caps a dense screen", () => expect(pixelRatioFor(3, 2)).toBe(2));
  it("keeps a plain screen", () => expect(pixelRatioFor(1.5, 2)).toBe(1.5));
  it("treats a missing ratio as 1", () => {
    expect(pixelRatioFor(undefined, 2)).toBe(1);
    expect(pixelRatioFor(0, 2)).toBe(1);
  });
});

describe("createRenderer", () => {
  it("returns null where there is no WebGL, so a game can show its fallback", () => {
    expect(createRenderer()).toBeNull();
  });
});
