# Tree Appreciator

A slow spot-the-difference game. Each round grows two 3D trees from one seed.
Tap a difference in either tree, drag or pinch to turn and zoom, and fill the
herbarium with finished pairs. Progress stays in the browser's local storage.

The game began as one file at commit `dafb677`. This copy is licensed under
Apache 2.0; see [the repository license](../../LICENSE). It is now TypeScript
modules under `src/`, built with Vite against npm `three` 0.128.0 (r128). Fonts
load from Google Fonts.

```sh
bun run --cwd games/tree-appreciator dev     # Vite dev server, reloads on edit
bun run serve tree-appreciator               # the built game at localhost:8000/tree-appreciator/
```
