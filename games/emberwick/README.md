# Emberwick

A 3D adventure game by [Simon Willison](https://github.com/simonw). On Harvest
Eve the Hearthstone is gone, and every fire in the village dies at midnight
unless it is lit again. Walk the village, talk to its people, cast what your
lantern has learned and find out who took the stone.

The game is imported from the v11 build Simon Willison published at
[simonw.github.io/emberwick](https://simonw.github.io/emberwick/v11/emberwick.html).
Upstream carries no licence. See [NOTICE](../../NOTICE).

Upstream ships one page whose module script is the files in `src/`, joined in
path order. The Vite plugin keeps that assembly for the upstream runtime.
`index.html` is that page with the script replaced by `<script src="/game.js">`.
Area data, builders, text parsing and world lifecycle live under
`src/19_areas/`, inside the `EmberwickAreas` namespace. The in-game editor lives
under `src/20_editor/`, inside the `EmberwickEditor` namespace. Each namespace
keeps its implementation private and exposes a typed API to the other game
systems. The plugin also points upstream's `'__THREE__'` placeholder at the
`three` package, pinned to upstream's 0.170.0.

The source is TypeScript checked with `strict`. `tools/typecheck.ts` writes the
joined runtime to `.typecheck/game.ts` and `tsc` checks that compilation unit,
including the editor namespace boundary. The page loads its fonts from Google
Fonts.

`<meta charset="utf-8">` was added to the page: GitHub Pages names the charset
in its response header, Cloudflare does not, and without it the browser garbles
the page's dashes and ellipses.

```sh
bun run --cwd games/emberwick dev     # Vite dev server, reloads on edit
bun run serve emberwick               # the built game at localhost:8000/emberwick/
```
