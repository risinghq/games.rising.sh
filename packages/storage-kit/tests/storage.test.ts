import { afterEach, describe, expect, it, vi } from "vitest";
import {
  itemKeys,
  readItem,
  readJson,
  removeItem,
  writeItem,
  writeJson,
} from "../src";

// Like the real thing: stored keys are the object's own enumerable properties.
function memoryStorage() {
  const s: Record<string, string> = {};
  const method = (name: string, value: unknown) =>
    Object.defineProperty(s, name, { value, enumerable: false });
  method("getItem", (k: string) => s[k] ?? null);
  method("setItem", (k: string, v: string) => {
    s[k] = v;
  });
  method("removeItem", (k: string) => {
    delete s[k];
  });
  return s as unknown as Storage;
}

afterEach(() => vi.unstubAllGlobals());

describe("storage-kit", () => {
  it("round-trips strings and JSON and lists keys", () => {
    vi.stubGlobal("localStorage", memoryStorage());
    expect(writeItem("a", "1")).toBe(true);
    expect(readItem("a")).toBe("1");
    expect(writeJson("j", { n: 2 })).toBe(true);
    expect(readJson("j", null)).toEqual({ n: 2 });
    expect(itemKeys().sort()).toEqual(["a", "j"]);
    removeItem("a");
    expect(readItem("a")).toBeNull();
  });

  it("falls back on missing or corrupt JSON", () => {
    const s = memoryStorage();
    vi.stubGlobal("localStorage", s);
    s.setItem("bad", "{nope");
    expect(readJson("bad", 7)).toBe(7);
    expect(readJson("missing", 8)).toBe(8);
  });

  it("never throws when storage is blocked", () => {
    const boom = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", new Proxy({}, { get: boom, ownKeys: boom }));
    expect(readItem("a")).toBeNull();
    expect(writeItem("a", "1")).toBe(false);
    expect(writeJson("a", 1)).toBe(false);
    expect(readJson("a", 3)).toBe(3);
    expect(() => removeItem("a")).not.toThrow();
    expect(itemKeys()).toEqual([]);
  });
});
