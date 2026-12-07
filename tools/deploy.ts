// Builds one target and deploys it as its own Cloudflare Worker. A target is a
// folder under games/, the front page "index" or the sign-in Worker "account".
// Each game is served on games.rising.sh/<name>; the front page takes every
// other path.
//
//   bun run deploy <target>...        build and deploy each target
//   bun run deploy --dry-run          build and check every target, no upload
//   bun run deploy --changed <base>   print the targets changed since <base>
import { $ } from "bun";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";

const HOST = "games.rising.sh";
const ZONE = "rising.sh";
const COMPATIBILITY_DATE = "2026-10-01";
export const INDEX = "index";
export const ACCOUNT = "account";

// Targets that live under apps/ instead of games/.
const APPS = [INDEX, ACCOUNT];

// The D1 database holding accounts. The id is an address, not a secret.
const ACCOUNT_DATABASE = {
  binding: "DB",
  database_name: "games-account",
  database_id: "2208297b-c177-4475-9ec4-8d41b49a3391",
};

const targetDir = (target: string) =>
  APPS.includes(target) ? join("apps", target) : join("games", target);

// A change under one of these paths can change every build.
const SHARED = [
  "package.json",
  "bun.lock",
  "mise.toml",
  "tools/deploy.ts",
  ".github/workflows/deploy.yml",
];

export function listTargets(root: string): string[] {
  const games = readdirSync(join(root, "games"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "node_modules")
    .map((entry) => entry.name)
    .sort();
  return [...games, ...APPS];
}

/** For each package folder under packages/, the targets that depend on it,
 * directly or through another package. */
export type PackageUsers = Record<string, string[]>;

function readManifest(dir: string) {
  const file = join(dir, "package.json");
  if (!existsSync(file)) return null;
  const manifest = JSON.parse(readFileSync(file, "utf8")) as {
    name?: string;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  return {
    name: manifest.name ?? "",
    deps: Object.keys({
      ...manifest.dependencies,
      ...manifest.devDependencies,
    }),
  };
}

export function packageUsers(root: string, targets: string[]): PackageUsers {
  const folders = readdirSync(join(root, "packages"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "node_modules")
    .map((entry) => entry.name);
  const byName = new Map<string, string>();
  const needs = new Map<string, string[]>();
  for (const folder of folders) {
    const manifest = readManifest(join(root, "packages", folder));
    if (!manifest) continue;
    byName.set(manifest.name, folder);
    needs.set(folder, manifest.deps);
  }
  const reach = (deps: string[], seen: Set<string>) => {
    for (const dep of deps) {
      const folder = byName.get(dep);
      if (!folder || seen.has(folder)) continue;
      seen.add(folder);
      reach(needs.get(folder) ?? [], seen);
    }
    return seen;
  };

  const users: PackageUsers = Object.fromEntries(folders.map((f) => [f, []]));
  for (const target of targets) {
    const manifest = readManifest(join(root, targetDir(target)));
    for (const folder of reach(manifest?.deps ?? [], new Set()))
      users[folder]?.push(target);
  }
  return users;
}

/** The targets a change to `files` affects, in `targets` order. */
export function affectedTargets(
  files: string[],
  targets: string[],
  users: PackageUsers,
): string[] {
  const hit = new Set<string>();
  for (const file of files) {
    if (SHARED.some((path) => file === path || file.startsWith(path)))
      return targets;
    const pkg = /^packages\/([^/]+)\//.exec(file)?.[1];
    if (pkg) {
      const owners = users[pkg];
      // A folder with no manifest is not a package: treat it as shared.
      if (!owners) return targets;
      for (const user of owners) hit.add(user);
    }
    const app = /^apps\/([^/]+)\//.exec(file)?.[1];
    if (app && APPS.includes(app)) hit.add(app);
    const game = /^games\/([^/]+)\/(.*)$/.exec(file);
    if (!game) continue;
    const [, name = "", rest] = game;
    hit.add(name);
    // The front page lists every game from its game.json.
    if (rest === "game.json") hit.add(INDEX);
  }
  return targets.filter((target) => hit.has(target));
}

/** The Worker config for a target whose assets sit in ./assets. */
export function workerConfig(target: string) {
  const routes =
    target === INDEX
      ? // Cloudflare picks the most specific route, so the game Workers keep
        // their paths and no path falls through to the zone's empty origin.
        [`${HOST}/*`]
      : [`${HOST}/${target}`, `${HOST}/${target}/*`];
  const base = {
    name: `games-${target}`,
    compatibility_date: COMPATIBILITY_DATE,
    routes: routes.map((pattern) => ({ pattern, zone_name: ZONE })),
  };
  if (target !== ACCOUNT) return { ...base, assets: { directory: "./assets" } };
  // The Worker answers first, serves its pages from the assets binding and
  // handles the auth routes itself. Paths are relative to the config file.
  return {
    ...base,
    main: "../../apps/account/worker/index.ts",
    compatibility_flags: ["nodejs_compat"],
    assets: {
      directory: "./assets",
      binding: "ASSETS",
      run_worker_first: true,
    },
    d1_databases: [
      {
        ...ACCOUNT_DATABASE,
        migrations_dir: "../../apps/account/migrations",
      },
    ],
  };
}

/**
 * Builds a target and lays it out as its Worker serves it:
 * .deploy/<target>/assets/ is the site root, and a game's files sit under
 * assets/<target>/ so they serve from /<target>/. Returns the stage folder.
 */
export async function stage(root: string, target: string): Promise<string> {
  const dir = join(root, targetDir(target));
  if (!existsSync(join(dir, "package.json")))
    throw new Error(`unknown target "${target}"`);
  await $`bun run build`.cwd(dir);
  const stage = join(root, ".deploy", target);
  rmSync(stage, { recursive: true, force: true });
  const assets = join(stage, "assets", target === INDEX ? "" : target);
  mkdirSync(assets, { recursive: true });
  cpSync(join(dir, "dist"), assets, { recursive: true });
  return stage;
}

async function deploy(root: string, target: string, dryRun: boolean) {
  const config = join(await stage(root, target), "wrangler.json");
  await Bun.write(config, JSON.stringify(workerConfig(target), null, 2));
  // The schema goes first, so the new code never meets an old table.
  if (target === ACCOUNT && !dryRun)
    await $`bunx wrangler d1 migrations apply DB --remote --config ${config}`.cwd(
      root,
    );
  const flags = dryRun ? ["--dry-run"] : [];
  await $`bunx wrangler deploy --config ${config} ${flags}`.cwd(root);
}

async function changedFiles(
  root: string,
  base: string,
): Promise<string[] | null> {
  const known = await $`git cat-file -e ${base}^{commit}`
    .cwd(root)
    .nothrow()
    .quiet();
  if (/^0+$/.test(base) || known.exitCode !== 0) return null;
  const out = await $`git diff --name-only ${base} HEAD`.cwd(root).text();
  return out.split("\n").filter(Boolean);
}

export function parseDeployArgs(args: string[]) {
  const unknown = args.find(
    (arg) => arg.startsWith("-") && arg !== "--dry-run",
  );
  if (unknown) throw new Error(`unknown option "${unknown}"`);

  const dryRun = args.includes("--dry-run");
  const targets = args.filter((arg) => arg !== "--dry-run");
  if (targets.length === 0 && !dryRun)
    throw new Error("usage: deploy <target>...");
  return { targets, dryRun };
}

if (import.meta.main) {
  const root = join(import.meta.dir, "..");
  const args = Bun.argv.slice(2);
  const targets = listTargets(root);
  if (args[0] === "--changed") {
    const [, base, ...extra] = args;
    if (!base || extra.length)
      throw new Error("usage: deploy --changed <base>");
    // A base git cannot resolve, such as the zero sha of a new branch,
    // deploys everything.
    const files = await changedFiles(root, base);
    console.log(
      JSON.stringify(
        files
          ? affectedTargets(files, targets, packageUsers(root, targets))
          : targets,
      ),
    );
  } else {
    const { targets: named, dryRun } = parseDeployArgs(args);
    for (const target of named.length ? named : targets)
      await deploy(root, target, dryRun);
  }
}
