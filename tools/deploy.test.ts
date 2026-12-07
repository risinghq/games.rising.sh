import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  affectedTargets,
  packageUsers,
  parseDeployArgs,
  workerConfig,
} from "./deploy";

const targets = ["chroma", "emberwick", "index"];
const users = {
  "sim-kit": ["chroma", "emberwick"],
  "audio-kit": ["emberwick"],
};

test("a game change deploys that game", () => {
  expect(affectedTargets(["games/chroma/src/main.ts"], targets, users)).toEqual(
    ["chroma"],
  );
});

test("a game.json change also deploys the front page", () => {
  expect(
    affectedTargets(["games/emberwick/game.json"], targets, users),
  ).toEqual(["emberwick", "index"]);
});

test("a shared change deploys everything", () => {
  expect(affectedTargets(["README.md", "bun.lock"], targets, users)).toEqual(
    targets,
  );
});

test("a package change deploys only the targets that depend on it", () => {
  expect(
    affectedTargets(["packages/audio-kit/src/a.ts"], targets, users),
  ).toEqual(["emberwick"]);
  expect(
    affectedTargets(["packages/sim-kit/src/rng.ts"], targets, users),
  ).toEqual(["chroma", "emberwick"]);
});

test("a folder under packages/ with no manifest deploys everything", () => {
  expect(affectedTargets(["packages/new/src/a.ts"], targets, users)).toEqual(
    targets,
  );
});

test("docs and other workflows deploy nothing", () => {
  expect(
    affectedTargets(["README.md", ".github/workflows/pr.yml"], targets, users),
  ).toEqual([]);
});

test("package users follow workspace dependencies through other packages", () => {
  const root = mkdtempSync(join(tmpdir(), "deploy-"));
  const write = (dir: string, manifest: object) => {
    mkdirSync(join(root, dir), { recursive: true });
    writeFileSync(join(root, dir, "package.json"), JSON.stringify(manifest));
  };
  write("packages/base", { name: "@x/base" });
  write("packages/mid", {
    name: "@x/mid",
    dependencies: { "@x/base": "workspace:*" },
  });
  write("packages/lone", { name: "@x/lone" });
  write("games/a", { name: "a", dependencies: { "@x/mid": "workspace:*" } });
  write("games/b", { name: "b" });
  write("apps/index", { name: "index" });
  expect(packageUsers(root, ["a", "b", "index"])).toEqual({
    base: ["a"],
    mid: ["a"],
    lone: [],
  });
});

test("deploy options are parsed before targets run", () => {
  expect(parseDeployArgs(["emberwick", "--dry-run"])).toEqual({
    targets: ["emberwick"],
    dryRun: true,
  });
  expect(() => parseDeployArgs(["emberwick", "--not-a-flag"])).toThrow(
    'unknown option "--not-a-flag"',
  );
});

test("a game serves under its own path; the front page takes the rest", () => {
  expect(workerConfig("chroma").routes.map((r) => r.pattern)).toEqual([
    "games.rising.sh/chroma",
    "games.rising.sh/chroma/*",
  ]);
  expect(workerConfig("index").routes.map((r) => r.pattern)).toEqual([
    "games.rising.sh/*",
  ]);
});

test("the account Worker answers first on /account and owns its database", () => {
  const config = workerConfig("account");
  expect(config.routes.map((r) => r.pattern)).toEqual([
    "games.rising.sh/account",
    "games.rising.sh/account/*",
  ]);
  expect(config).toMatchObject({
    assets: { binding: "ASSETS", run_worker_first: true },
    d1_databases: [{ binding: "DB", database_name: "games-account" }],
  });
});

test("an account change deploys the account Worker only", () => {
  const all = ["chroma", "index", "account"];
  expect(affectedTargets(["apps/account/ui/App.tsx"], all, {})).toEqual([
    "account",
  ]);
  expect(
    affectedTargets(["packages/account/src/index.ts"], all, {
      account: ["account"],
    }),
  ).toEqual(["account"]);
});
