import { describe, expect, it } from "vitest";
import { clamp, lerp, smoothstep } from "../src";

describe("scalar helpers", () => {
  it("clamps to the range", () => {
    expect([clamp(-1, 0, 2), clamp(1, 0, 2), clamp(3, 0, 2)]).toEqual([
      0, 1, 2,
    ]);
  });

  it("lerps between two values", () => {
    expect([lerp(10, 20, 0), lerp(10, 20, 0.25), lerp(10, 20, 1)]).toEqual([
      10, 12.5, 20,
    ]);
  });

  it("eases from 0 to 1 and holds outside the edges", () => {
    expect(smoothstep(2, 4, 1)).toBe(0);
    expect(smoothstep(2, 4, 3)).toBe(0.5);
    expect(smoothstep(2, 4, 9)).toBe(1);
  });
});
