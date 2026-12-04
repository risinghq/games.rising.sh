import * as THREE from "three";
import { MOODS, SEASONS } from "../data.js";
import { TU } from "../geometry/uniforms.js";
import type { Season, Tree } from "../types.js";
import { RNG, lin } from "../util.js";
import { type BurstLayer, type BurstOptions, Bursts } from "./bursts.js";
import type { ClearZone } from "./clearZones.js";
import { Grass } from "./grass.js";
import { Ground } from "./ground.js";
import { Horizon } from "./horizon.js";
import { Lighting } from "./lighting.js";
import { MoodFade, groundFogOf, moodValues, particlesFor } from "./mood.js";
import { AmbientParticles } from "./particles.js";
import { Rocks } from "./rocks.js";
import { Sky } from "./sky.js";

export type { BurstLayer, BurstOptions, ClearZone };

/** Grass starts this far past the trunk, and so do the rocks. */
const trunkClearance = (tree: Tree) => tree.trunkRad * 1.6 + 0.55;

/** The world around the trees: sky, ground, light, scenery and particles. */
class Environment {
  private scene!: THREE.Scene;
  private renderer!: THREE.WebGLRenderer;
  private sky!: Sky;
  private ground!: Ground;
  private horizon!: Horizon;
  private lighting!: Lighting;
  private grass!: Grass;
  private rocks!: Rocks;
  private ambient!: AmbientParticles;
  private bursts!: Bursts;
  private fade = new MoodFade(moodValues("noon", "spring"));
  private moodKey = "noon";

  init(scene: THREE.Scene, renderer: THREE.WebGLRenderer): void {
    this.scene = scene;
    this.renderer = renderer;
    this.sky = new Sky(scene);
    scene.fog = new THREE.Fog(0xffffff, 50, 300);
    this.ground = new Ground(scene);
    this.horizon = new Horizon(scene);
    this.grass = new Grass(scene);
    this.rocks = new Rocks(scene);
    this.lighting = new Lighting(scene);
    this.ambient = new AmbientParticles(scene);
    this.bursts = new Bursts(scene);
  }

  /** The direction the sun's light travels from, in world space. */
  get sunDirection(): THREE.Vector3 {
    return this.fade.current.sunDir;
  }

  setMood(key: string, season: Season, instant: boolean): void {
    this.moodKey = key;
    this.fade.set(moodValues(key, season), instant);
    this.ambient.want(particlesFor(key, season));
  }

  /** Autumn leaves fall in the tree's own colours. */
  setLeafColors(hexes: readonly string[]): void {
    if (hexes.length)
      this.ambient.setColors("leaves", hexes[0]!, hexes[1] ?? hexes[0]!);
  }

  /** A spring tree in bloom sheds petals instead of the season's default. */
  setBlossomPetals(a: string, b: string): void {
    this.ambient.setColors("petals", a, b);
    this.ambient.want("petals");
  }

  setPointScale(scale: number): void {
    this.ambient.setPointScale(scale);
    this.bursts.setPointScale(scale);
  }

  emit(layer: BurstLayer, origin: THREE.Vector3, options: BurstOptions): void {
    this.bursts.emit(layer, origin, options);
  }

  update(dt: number, time: number): void {
    this.fade.advance(dt);
    const m = this.fade.current;
    this.sky.update(time, m);
    this.scene.fog!.color.copy(m.fog);
    (this.scene.fog as THREE.Fog).near = m.fogNear;
    (this.scene.fog as THREE.Fog).far = m.fogFar;
    this.lighting.update(m);
    this.ground.tint(m);
    this.horizon.tint(m);
    TU.uSunCol.value.copy(m.sunCol).multiplyScalar(0.9);
    TU.uTransl.value = m.transl;
    this.renderer.toneMappingExposure = m.exposure;
    this.ambient.update(dt);
    this.bursts.update(dt);
  }

  /** Lay out everything that depends on the tree: shadows, grass, rocks, particle box. */
  fitToTree(
    tree: Tree,
    seed: number,
    zones: readonly ClearZone[],
    moodKey: string = this.moodKey,
  ): void {
    this.lighting.fitToTree(tree);
    this.ground.fitToTree(tree);
    this.ambient.fitToTree(tree);
    const rng = new RNG(seed ^ 0x77);
    const innerRadius = trunkClearance(tree);
    const mood = MOODS[moodKey]!;
    const fog = lin(mood.fog.color);
    const palette = SEASONS[tree.season].grass.map((hex) =>
      lin(hex).lerp(fog, groundFogOf(mood) * 0.9),
    );
    this.grass.plant({ tree, rng, palette, innerRadius, zones });
    this.rocks.scatter(tree.season, rng, innerRadius, zones);
  }
}

export const Env = new Environment();
