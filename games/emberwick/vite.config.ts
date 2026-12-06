import { gameConfig } from "@rising/vite-kit";
import { defineConfig } from "vite";

export default defineConfig(
  gameConfig({ url: import.meta.url, chunkSizeWarningLimit: 2000 }),
);
