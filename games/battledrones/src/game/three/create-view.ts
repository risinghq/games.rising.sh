import type { World } from "../../sim/types";
import { PLAYER } from "../../core/controller";
import { GroundGfx } from "./ground-gfx";
import { Particles } from "./particles";
import { Stage } from "./stage";
import { Terrain3D, type TerrainArt } from "./terrain";
import { Tweens } from "./tween";
import type { View } from "./view";

/** The 3D view of a world: the stage, its terrain, particles and the three layers of ground marks. */
export function createView(
  parent: HTMLElement,
  dpr: number,
  world: World,
  art: TerrainArt | null,
  uncharted: boolean,
): View {
  const stage = new Stage(parent, dpr);
  stage.setBiome(world.biome);
  const terrain = new Terrain3D(world, PLAYER, art, { uncharted });
  stage.scene.add(terrain.group);
  const particles = new Particles();
  stage.scene.add(particles.group);
  const heightAt = (x: number, y: number) => terrain.surfaceAt(x, y);
  const rig = stage.rig;
  const ground = new GroundGfx(rig, heightAt, { fog: true });
  const over = new GroundGfx(rig, heightAt, { order: 9 });
  const top = new GroundGfx(rig, heightAt, { onTop: true });
  stage.scene.add(ground.mesh, over.mesh, top.mesh);
  return {
    stage,
    scene: stage.scene,
    rig,
    tweens: new Tweens(),
    particles,
    terrain,
    screen: stage.screen,
    ground,
    over,
    top,
    dpr,
  };
}
