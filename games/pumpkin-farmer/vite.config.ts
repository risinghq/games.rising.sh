import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("src", import.meta.url)) } },
  // Relative, so the build serves from /pumpkin-farmer/.
  base: "./",
  build: { target: "es2022", outDir: "dist", chunkSizeWarningLimit: 1600 },
});
