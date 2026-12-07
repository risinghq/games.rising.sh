// Scaffolds games/<name>: a 3D game on @rising/scene-kit that builds and
// type checks as written. Run `bun run new-game <name> "<Title>" "<blurb>"`.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

export function scaffoldFiles(
  name: string,
  title: string,
  blurb: string,
): Record<string, string> {
  const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
  return {
    "package.json": json({
      name,
      version: "0.1.0",
      private: true,
      type: "module",
      scripts: {
        dev: "vite",
        build: "bun run typecheck && vite build",
        preview: "vite preview",
        typecheck: "tsc --noEmit",
        check: "bun run typecheck",
      },
      dependencies: {
        "@rising/scene-kit": "workspace:*",
        "@rising/vite-kit": "workspace:*",
        three: "catalog:",
      },
      devDependencies: {
        "@types/three": "catalog:",
        typescript: "catalog:",
        vite: "catalog:",
      },
    }),
    "game.json": json({ name, title, blurb }),
    "tsconfig.json": json({
      extends: "../../tsconfig.base.json",
      compilerOptions: {
        noUncheckedIndexedAccess: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
      },
      include: ["src"],
    }),
    "vite.config.ts": `import { gameConfig } from "@rising/vite-kit";
import { defineConfig } from "vite";

export default defineConfig(gameConfig({ url: import.meta.url }));
`,
    "index.html": `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<style>html,body{margin:0;height:100%;background:#101418}canvas{display:block;width:100%;height:100%}</style>
</head>
<body>
<canvas id="stage"></canvas>
<script type="module" src="src/main.ts"></script>
</body>
</html>
`,
    "src/main.ts": `import { createRenderer } from "@rising/scene-kit";
import * as THREE from "three";

const canvas = document.querySelector<HTMLCanvasElement>("#stage")!;
const renderer = createRenderer({ canvas });
if (!renderer) {
  document.body.textContent = "This browser cannot run WebGL.";
} else {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 1.5, 4);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2));
  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0xd9782d }),
  );
  scene.add(cube);

  const resize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener("resize", resize);
  resize();

  renderer.setAnimationLoop((ms) => {
    cube.rotation.y = ms / 1000;
    renderer.render(scene, camera);
  });
}
`,
  };
}

export function scaffold(
  root: string,
  name: string,
  title: string,
  blurb: string,
): string {
  if (!NAME.test(name))
    throw new Error(
      `"${name}" is not a folder name: use lower-case words joined by "-".`,
    );
  const dir = join(root, "games", name);
  if (existsSync(dir)) throw new Error(`games/${name} already exists.`);
  for (const [file, text] of Object.entries(
    scaffoldFiles(name, title, blurb),
  )) {
    const target = join(dir, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
  }
  return dir;
}

if (import.meta.main) {
  const [name, title, blurb] = process.argv.slice(2);
  if (!name || !title || !blurb) {
    console.error('usage: bun run new-game <name> "<Title>" "<blurb>"');
    process.exit(2);
  }
  console.log(
    `created ${scaffold(join(import.meta.dir, ".."), name, title, blurb)}`,
  );
}
