# Add a game

Make a folder under `games/` whose name is the game's path on the site:

```
games/<name>/
  package.json    a workspace package with a build script
  game.json       the front page entry
  vite.config.ts  base "./"
  index.html
```

`game.json` holds the folder name, a title, a one-line blurb and a hue for its
card:

```json
{
  "name": "<name>",
  "title": "Title",
  "blurb": "One line that says what the game is.",
  "hue": 250
}
```

Every game has the same scripts:

- `dev` runs `vite`, the dev server.
- `build` type checks, then runs `vite build` and writes `dist/`.
- `preview` runs `vite preview`.
- `typecheck` runs `tsc --noEmit`. The game's `tsconfig.json` extends the root
  `tsconfig.base.json` and includes every folder with TypeScript in it, `tools/`
  too.
- `check` runs in `bun run check`: `typecheck`, then `test` when the game has
  unit tests.

Build the vite config with `gameConfig` from `@rising/vite-kit`. It sets
`base: "./"`, so the build serves from `/<name>/`.

One script is optional:

- `gate` runs in `bun run gate`: the batch playtest that fails the pull request
  when the game's pacing or balance leaves its thresholds.

A game with a seeded simulation depends on `@rising/sim-kit` and never calls
`Math.random` (see [architecture](architecture.md#seeded-simulations)).

Add the game to the list in the root [README](../README.md). The front page
lists it from `game.json`; the index tests fail when a folder has no
`game.json`. The next push to `master` that touches the folder deploys it
([deploy](deploy.md)).
