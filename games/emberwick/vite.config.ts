import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ModuleKind, ScriptTarget, transpileModule } from "typescript";
import { defineConfig, type Plugin } from "vite";
import { sourceFiles } from "./tools/source-files";

const SRC = fileURLToPath(new URL("src", import.meta.url));
const GAME = "\0emberwick-game.ts";

/**
 * Serves /game.js as one module built the way upstream assembles v11: every
 * TypeScript source under src/ in path order, each under a path header. The
 * files share one scope, so they cannot be imported one by one. Upstream's
 * '__THREE__' placeholder becomes the three package.
 */
function game(): Plugin {
  return {
    name: "emberwick-game",
    resolveId: (id) => (id === "/game.js" ? GAME : null),
    load(id) {
      if (id !== GAME) return null;
      const files = sourceFiles(SRC);
      for (const name of files) this.addWatchFile(join(SRC, name));
      const joined = files
        .map(
          (name) =>
            `// ---- ${name} ----\n${readFileSync(join(SRC, name), "utf8")}`,
        )
        .join("\n")
        .replaceAll("'__THREE__'", "'three'");
      return transpileModule(joined, {
        compilerOptions: {
          target: ScriptTarget.ES2022,
          module: ModuleKind.ESNext,
        },
      }).outputText;
    },
  };
}

export default defineConfig({
  // Relative, so the build serves from /emberwick/.
  base: "./",
  build: { target: "es2022", outDir: "dist", chunkSizeWarningLimit: 2000 },
  plugins: [game()],
});
