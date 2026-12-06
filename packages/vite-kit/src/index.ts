import { fileURLToPath } from "node:url";
import type { UserConfig } from "vite";

export interface GameConfigOptions {
  /** The game's `import.meta.url`; `@` points at its `src` folder. */
  readonly url: string;
  /** Size in kB past which the build warns about a chunk. */
  readonly chunkSizeWarningLimit?: number;
}

/**
 * The build settings every game shares. Assets use relative URLs, so a build
 * serves from any path, such as /emberwick/.
 */
export function gameConfig(options: GameConfigOptions): UserConfig {
  return {
    resolve: {
      alias: { "@": fileURLToPath(new URL("src", options.url)) },
    },
    base: "./",
    build: {
      target: "es2022",
      outDir: "dist",
      chunkSizeWarningLimit: options.chunkSizeWarningLimit,
    },
  };
}
