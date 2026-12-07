# Deploy

Each game is a static Cloudflare Worker named `games-<name>`, served on
`games.rising.sh/<name>` and `games.rising.sh/<name>/*`. The front page,
[apps/index](../apps/index/), is the Worker `games-index` on
`games.rising.sh/*`. Cloudflare picks the most specific route, so each game
keeps its own paths and no path falls through to the zone's empty origin.

A deploy target is a folder name under `games/`, `index` for the front page, or
`account` for sign-in. [tools/deploy.ts](../tools/deploy.ts) deploys one:

```sh
bun run deploy chroma           # build, stage and deploy one target
bun run deploy --dry-run        # build every target and check its Worker config
```

It runs the target's `build` script, copies `dist/` to
`.deploy/<target>/assets/<target>/` (`assets/` for the front page), writes the
Worker config to `.deploy/<target>/wrangler.json` and runs `wrangler deploy`.
Wrangler warns that a game's routes serve assets on a path. It is expected.

`account` is the one target with code. [apps/account](../apps/account/) is the
Worker `games-account` on `games.rising.sh/account` and `/account/*`. It runs
before its assets (`run_worker_first`), answers `/account/api/auth/*` with
better-auth, answers `/account/api/progress` and `/account/api/plays` (saved
progress and play counts per account) and serves the sign-in page from the
`ASSETS` binding. Its accounts live in the D1 database `games-account`, bound as
`DB`. A deploy of `account` first runs `wrangler d1 migrations apply` for
`apps/account/migrations`, then uploads the Worker. A change to
`packages/account` also deploys it.

[deploy.yml](../.github/workflows/deploy.yml) runs on every push to `master`.
`bun tools/deploy.ts --changed <before>` lists the targets the push changed: a
game's folder deploys that game, a `game.json` or `apps/index/` change also
deploys the front page, and a change to a package under `packages/` deploys
every target that depends on it, directly or through another package. The
planner reads the `package.json` files, so a new dependency needs no list to
edit. A change to the root `package.json`, the lockfile, `mise.toml`, the deploy
tool or the workflow deploys everything. Each target deploys in its own matrix
job, so one failed game does not block the others. A run by hand from the
Actions tab takes a space-separated list of targets, or deploys all of them when
the list is empty.

## One-time setup

1. DNS. In the Cloudflare dashboard, open the `rising.sh` zone, then DNS, then
   Records. Add an `AAAA` record named `games` with the content `100::` and the
   proxy on. A Worker route only runs for a proxied hostname.
2. API token. Open My Profile, then API Tokens, then Create Token, then Custom
   token. Give it these permissions:
   - Account, Workers Scripts, Edit
   - Zone, Workers Routes, Edit
   - Zone, Zone, Read

   Limit the zone to `rising.sh`. Limit the account to the account that owns the
   zone. Copy the token once, when Cloudflare shows it.

3. Account id. In the dashboard, open Workers & Pages. The right-hand column
   shows the Account ID.
4. GitHub environment. In the repository, open Settings, then Environments, then
   New environment. Name it `production`.
5. GitHub secrets. Open Settings, then Secrets and variables, then Actions, and
   add two repository secrets:

   | Name                    | Value                  |
   | ----------------------- | ---------------------- |
   | `CLOUDFLARE_API_TOKEN`  | the token from step 2  |
   | `CLOUDFLARE_ACCOUNT_ID` | the account id, step 3 |

6. Sign-in. Create the D1 database once with `cf d1 create --name games-account`
   and put its id in `ACCOUNT_DATABASE` in tools/deploy.ts. Give the token
   Account, D1, Edit so a deploy can apply migrations. After the first deploy of
   `account`, set the signing secret once, from the repository root:

   ```sh
   openssl rand -base64 32 | bunx wrangler secret put BETTER_AUTH_SECRET \
     --config .deploy/account/wrangler.json
   ```

   A later deploy keeps the secret. Rotating it signs every player out.

7. First deploy. Open Actions, choose `deploy`, and press Run workflow with an
   empty target list. Then open `https://games.rising.sh/`.

## Deploy from your machine

```sh
export CLOUDFLARE_API_TOKEN=<token>
export CLOUDFLARE_ACCOUNT_ID=<account id>
bun install
bun run deploy <target>
```
