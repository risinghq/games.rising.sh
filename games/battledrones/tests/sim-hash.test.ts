import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { simHash } from "../tools/arena/files";

const roots: string[] = [];

/** A project root whose src/sim holds `files`. */
function project(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "sim-hash-"));
  roots.push(root);
  mkdirSync(join(root, "src/sim"), { recursive: true });
  for (const [name, text] of Object.entries(files))
    writeFileSync(join(root, "src/sim", name), text);
  return root;
}

afterEach(() => {
  for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true });
});

const CODE = `export function damage(a: number, b: number): number {
  return a * 2 + b;
}
`;

describe("the sim hash", () => {
  it("ignores comments, formatting and type annotations", () => {
    const plain = project({ "a.ts": CODE });
    const edited = project({
      "a.ts": `// armour counts double
export function damage(a:number,   b : number) :number{
  /* sum */
  return a*2+b
}
export type Unused = { x: number };
`,
    });
    expect(simHash(edited)).toBe(simHash(plain));
  });

  it("changes when the code's behaviour changes", () => {
    const base = project({ "a.ts": CODE });
    const changed = project({ "a.ts": CODE.replace("a * 2", "a * 3") });
    expect(simHash(changed)).not.toBe(simHash(base));
  });

  it("changes when a file is renamed or added", () => {
    const base = project({ "a.ts": CODE });
    expect(simHash(project({ "b.ts": CODE }))).not.toBe(simHash(base));
    expect(simHash(project({ "a.ts": CODE, "b.ts": "export {};" }))).not.toBe(
      simHash(base),
    );
  });

  it("hashes a file that is not TypeScript by its bytes", () => {
    const base = project({ "data.json": "[1]" });
    expect(simHash(project({ "data.json": "[1] " }))).not.toBe(simHash(base));
  });
});
