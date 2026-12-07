# Emberwick

A 3D adventure game. On Harvest Eve the Hearthstone is gone, and every fire in
the village dies at midnight unless it is lit again. Walk the village, talk to
its people, cast what your lantern has learned and find out who took the stone.

The game is imported from its v11 build. This copy is licensed under Apache 2.0;
see [the repository license](../../LICENSE).

Upstream ships one page whose module script is the files in `src/`, joined in
path order. Here each file is an ES module that imports what it uses, and
`src/entry.ts` is the page's script. It imports the modules nothing else
imports; every other module loads through them. The folders name the parts of
the game: `areas/` (area data, builders, text parsing), `editor/` (the in-game
editor), `world/`, `village/`, `chars/`, `audio/` and so on. A `let` that other
modules write is changed through an exported setter, because an import cannot be
assigned to. Upstream's `'__THREE__'` placeholder is now a plain
`import * as THREE from 'three'`, pinned to upstream's 0.170.0.

## Layers

Fallow enforces the layers ([.fallowrc.json](../../.fallowrc.json)). A layer
imports values only from itself and the layers listed before it. An
`import type` may point at a later layer.

1. `core/`, `props/`, `build/`: geometry, materials, terrain and the build
   steps. Nothing from the game's state.
2. `registry/` and `state.ts`: the singletons the game shares (the scene, the
   camera rig `CAM`, the UI, editor, cutscene and quest tables, the `TALK`
   conversation table). Each is a declaration with no behaviour. Content modules
   fill them in at boot (`setup/setup-story.ts`).
3. `world/`, `vegetation/`, `village/`, `under/`, `regions/`: the places.
4. `chars/`, `audio/`, `dialog/`, `systems/`, `combat/`, `magic/`: what runs
   each frame.
5. `story/`, `finale/`, `scenes/`, `setup/`: the narrative and its wiring.
6. `ui/`, `areas/`, `editor/`, `main/` and `entry.ts`: the top.

A module that two layers need goes down to `registry/`, and the layer that owns
the behaviour writes into it. `registerConversations()` and `registerQuests()`
do this for `TALK` and the quests.

The source is TypeScript checked with `strict`; `tsc --noEmit` checks `src/`.
The page loads its fonts from Google Fonts.

`<meta charset="utf-8">` was added to the page: GitHub Pages names the charset
in its response header, Cloudflare does not, and without it the browser garbles
the page's dashes and ellipses.

```sh
bun run --cwd games/emberwick dev     # Vite dev server, reloads on edit
bun run serve emberwick               # the built game at localhost:8000/emberwick/
```
