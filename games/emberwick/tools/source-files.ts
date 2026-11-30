import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

export function sourceFiles(root: string): string[] {
  const files: string[] = [];

  function collect(dir: string): void {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) collect(path);
      else if (entry.isFile() && entry.name.endsWith(".ts"))
        files.push(relative(root, path).split(sep).join("/"));
    }
  }

  collect(root);
  return files.sort();
}
