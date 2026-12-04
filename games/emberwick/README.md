# Emberwick

A 3D adventure game by [Simon Willison](https://github.com/simonw). On Harvest
Eve the Hearthstone is gone, and every fire in the village dies at midnight
unless it is lit again. Walk the village, talk to its people, cast what your
lantern has learned and find out who took the stone.

The game is imported from the v11 build Simon Willison published at
[simonw.github.io/emberwick](https://simonw.github.io/emberwick/v11/emberwick.html).
Upstream carries no licence. See [NOTICE](../../NOTICE).

Upstream ships one page whose module script is the files in `src/`, joined in
path order. Here each file is an ES module that imports what it uses, and
`src/entry.ts` is the page's script. It imports the modules nothing else
imports; every other module loads through them. The folders name the parts of
the game: `areas/` (area data, builders, text parsing), `editor/` (the in-game
editor), `world/`, `village/`, `chars/`, `audio/` and so on. A `let` that other
modules write is changed through an exported setter, because an import cannot be
assigned to. Upstream's `'__THREE__'` placeholder is now a plain
`import * as THREE from 'three'`, pinned to upstream's 0.170.0.

The source is TypeScript checked with `strict`; `tsc --noEmit` checks `src/`.
The page loads its fonts from Google Fonts.

`<meta charset="utf-8">` was added to the page: GitHub Pages names the charset
in its response header, Cloudflare does not, and without it the browser garbles
the page's dashes and ellipses.

```sh
bun run --cwd games/emberwick dev     # Vite dev server, reloads on edit
bun run serve emberwick               # the built game at localhost:8000/emberwick/
```
