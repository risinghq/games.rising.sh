import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { sourceFiles } from "./source-files";

const SRC = fileURLToPath(new URL("../src", import.meta.url));
const OUT = fileURLToPath(new URL("../.typecheck", import.meta.url));

mkdirSync(OUT, { recursive: true });
const files = sourceFiles(SRC);
writeFileSync(
  join(OUT, "game.ts"),
  files
    .map((name) => readFileSync(join(SRC, name), "utf8"))
    .join("\n")
    .replaceAll("'__THREE__'", "'three'"),
);
