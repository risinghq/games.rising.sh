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

## Fallow

```sh
bun run fallow   # unused files and exports, import cycles, boundaries
```

[Fallow](https://fallow.tools) reads the import graph.
[.fallowrc.json](../.fallowrc.json) lists the entry points (each game's tools
and tests) and the boundaries: a game and `apps/index` import only from
`packages/*`, never from each other. Unused exports, unused files and import
cycles are warnings, so they show the debt without failing `check`. A boundary
violation fails the run. Fix a warning by deleting the code, dropping the
`export`, or pointing an import at the module that owns the name instead of at a
barrel.

A game's own README lists its other scripts, such as Chroma's `batch` and Battle
Drones' `arena`, `balance` and art pipeline.
