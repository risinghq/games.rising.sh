# Add a game

Start from the scaffold. It writes every file below, builds and type checks as
written, and draws a spinning cube through `@rising/scene-kit`:

```
bun run new-game <name> "<Title>" "<blurb>"
bun install
```

The rest of this page says what the scaffold holds and why.

Make a folder under `games/` whose name is the game's path on the site:

```
games/<name>/
  package.json    a workspace package with a build script
  game.json       the front page entry
  vite.config.ts  base "./"
  index.html
```

`game.json` holds the folder name, a title and a one-line blurb:

```json
{
  "name": "<name>",
  "title": "Title",
  "blurb": "One line that says what the game is."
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

A 3D game depends on `@rising/scene-kit` and gets its renderer from
`createRenderer`: colour space, tone mapping, pixel ratio and shadows are set
once. It returns `null` when the browser has no WebGL, and the game decides what
to show. Every game uses the catalog `three` version in the root `package.json`.

Add the game to the list in the root [README](../README.md). The front page
lists it from `game.json`; the index tests fail when a folder has no
`game.json`. The next push to `master` that touches the folder deploys it
([deploy](deploy.md)).

## Saving progress to the account

A game keeps playing from its own local save. To copy that save to the signed-in
player's account, depend on `@rising/account` and call `createSync("<name>")`.
Chroma is the reference (`games/chroma/src/account.ts` and `profile.ts`):

- Settle the two copies once, when the game opens, with `planSlot`. It answers
  `ask` only when both sides hold progress this device never synced; ask the
  player then, and never overwrite silently.
- After each local write, `push` the slot. A `conflict` hands back the server's
  copy; the game decides which to keep.
- Call `recordPlay` when a run ends.
- A visitor gets `null` from `pull` and `skipped` from `push`. The game plays on
  unchanged.

The game owns its save format and version. The server stores the JSON as given,
up to 512 KB per slot (`save`, `photos`, `settings`).
