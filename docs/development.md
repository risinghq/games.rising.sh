# Development

[mise](https://mise.jdx.dev) pins Bun and Node (`mise.toml`). Install them and
the workspace:

```sh
mise install
bun install
```

## Run

```sh
bun run serve                        # build every target, serve localhost:8000
bun run serve chroma emberwick       # build and serve only these
bun run --cwd games/chroma dev       # one game's Vite dev server, reloads on edit
```

`serve` ([tools/serve.ts](../tools/serve.ts)) serves the same staged files the
deploy uploads, under the same paths: `/<name>/` for a game and `/` for the
front page. `PORT` changes the port.

## Check

```sh
bun run check   # format check, tools tests, every workspace's check script
bun run gate    # every workspace's gate script
bun run fix     # format everything with oxfmt
```

The pull request check ([pr.yml](../.github/workflows/pr.yml)) runs parallel
jobs: `check:ci` (`check` without Battle Drones' tests), those tests in three
shards, `gate`, and `bun run deploy --dry-run`.

Every game's `tsconfig.json` extends [tsconfig.base.json](../tsconfig.base.json)
and adds only what is its own: path aliases, extra folders, and the stricter
flags it passes (`noUncheckedIndexedAccess`, `noUnusedLocals`,
`noUnusedParameters`). Emberwick passes the unused-code flags. It does not pass
`noUncheckedIndexedAccess` on purpose: it indexes arrays unchecked in 967 places
across 153 files, mostly in per-frame simulation code that has no tests. Fixing
them would add `!` assertions, which check nothing, or change behavior that
cannot be verified. The flag cannot be scoped to a folder: `tsc` applies it to
every file a folder imports, and `core/` and `world/` import most of the game.
Turn it on for the whole game once the simulation code has tests. `tools/` and
`apps/index` do the same through their own tsconfig, and
`bun run typecheck:tools` checks the root tools. `check` and `check:ci` run it.

## Dependency versions

The root `package.json` holds a `catalog` for the tools every package shares:
`typescript`, `vite`, `vite-node`, `vitest` and `@types/node`. A package writes
`"catalog:"` as the version, so one edit upgrades them all. `three` is not in
the catalog on purpose. Tree Appreciator is written against r128 (0.128.0),
Emberwick and Pumpkin Farmer use 0.170.0, and Battle Drones uses ^0.185. Raising
a game's version changes how it looks, so each game moves on its own.

## Fallow

```sh
bun run fallow   # unused files and exports, import cycles, boundaries
```

[Fallow](https://fallow.tools) reads the import graph.
[.fallowrc.json](../.fallowrc.json) lists the entry points (each game's tools
and tests) and the boundaries: a game and `apps/index` import only from
`packages/*`, never from each other. An unused export or a boundary violation
fails the run, and `check:ci` runs it. Import cycles, duplicate exports and
unused class members are warnings for now: they show the debt without failing.
Fix a finding by deleting the code, dropping the `export`, or pointing an import
at the module that owns the name instead of at a barrel. Unused type exports are
off: a module's exported types are its vocabulary, even before anything imports
them.

A game's own README lists its other scripts, such as Chroma's `batch` and Battle
Drones' `arena`, `balance` and art pipeline.
