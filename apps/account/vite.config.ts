import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  root: here("ui"),
  // The Worker serves the pages under /account/.
  base: "/account/",
  esbuild: { jsx: "automatic", jsxImportSource: "preact" },
  build: { outDir: here("dist"), emptyOutDir: true },
  test: {
    root: here("."),
    include: ["tests/**/*.test.{ts,tsx}"],
    environment: "node",
  },
});
