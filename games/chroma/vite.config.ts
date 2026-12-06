import { gameConfig } from "@rising/vite-kit";
import { defineConfig } from "vitest/config";

export default defineConfig({
  ...gameConfig({ url: import.meta.url, chunkSizeWarningLimit: 2000 }),
  test: { include: ["tests/**/*.test.ts"], environment: "node" },
});
