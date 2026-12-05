import * as THREE from "three";
import type { Biome, Faction, World } from "../../../sim/types";
import type { Canopy } from "../canopy";
import { fowUniforms, modelMat } from "../materials";
import { cloudTexture } from "../textures";
import { bridgeGeometry } from "./bridges";
import { Shroud } from "./fog";
import { buildGround } from "./ground";
import { Heightfield } from "./heights";
import {
  FOG_TARGET,
  LOOK,
  edgeUniforms,
  type BiomeLook,
  type TerrainArt,
} from "./look";
import { Piles } from "./piles";
import { buildRocks, buildTrees } from "./scatter";
import { stoneOf, type Stone } from "./stone";
import { PaintedColors } from "./tex";
import { buildWater } from "./water";

/** How strongly the drifting cloud shadows read per biome (the rest: 0.3). */
const CLOUD_STRENGTH: Partial<Record<Biome, number>> = {
  volcanic: 0.4,
  arctic: 0.22,
  tropical: 0.32,
};

/**
 * The 3D battlefield. The map grid becomes a heightfield — rock outcrops
 * rise into craggy mesas, rivers and lava cut real channels, fords dip under
 * a shallow skin of water, rough ground buckles — and the painted terrain
 * art is draped over it as the albedo, so every map keeps its hand-painted
 * look with real relief, lighting and shadows; where the outcrops rise
 * steeply the paint would smear, so their cliff walls show the biome's rock
 * material (the same stone the painter used) projected onto them. On top:
 * animated water (or lava, or an icy sea), bridges, instanced trees per
 * biome, rock crags in that stone, coloured from the painted rock beneath,
 * scrap heaps and glowing crystal clusters that shrink as they're mined,
 * drifting cloud shadows and the fog of war. Past the map's edge the land
 * carries on as a skirt: the map mirrored for a tile or two, easing within
 * a few tiles into the biome's open ground, dimmed so the bounds read, and
 * fading into the sky colour, so the world never ends in a void.
 */
export class Terrain3D {
  readonly group = new THREE.Group();
  readonly look: BiomeLook;
  private field: Heightfield;
  private shroud: Shroud;
  private piles: Piles;
  /** The trees, thinned over squads in the woods (null: no woods). */
  private canopy: Canopy | null;
  private edge = edgeUniforms();
  private waterTime = { value: 0 };
  private cloud = new THREE.Vector2();
  private time = 0;

  /**
   * `uncharted`: the map is played blind (mode.ts unchartedMatch), so its unexplored ground is shrouded
   * outright. Everything here (trees, crags, piles, bridges, water) is fogged by where it stands, and the
   * skirt past the edge by the map tile it mirrors (glsl.ts), so the shroud hides all of it.
   */
  constructor(
    private world: World,
    player: Faction,
    art: TerrainArt | null,
    opts: { uncharted?: boolean } = {},
  ) {
    this.look = LOOK[world.biome];
    this.field = new Heightfield(world);
    const painted = art
      ? new PaintedColors(
          world.width,
          world.height,
          art.chunks,
          art.pxPerTile,
          art.chunk,
        )
      : null;
    const stone: Stone | null = art?.rock
      ? stoneOf(world, this.look.stone, art.rock, painted)
      : null;
    buildGround(this.group, {
      world,
      field: this.field,
      look: this.look,
      edge: this.edge,
      stone,
      art,
      painted,
    });
    buildWater(
      this.group,
      world,
      this.field,
      this.look,
      this.edge,
      this.waterTime,
    );
    this.buildBridges();
    this.canopy = buildTrees(this.group, world, this.field);
    buildRocks(this.group, world, this.field, this.look, stone, painted);
    this.piles = new Piles(world, this.field, this.group);
    this.shroud = new Shroud(
      world,
      player,
      opts.uncharted ? FOG_TARGET.uncharted : FOG_TARGET.unexplored,
    );
    fowUniforms.uCloudMap.value = cloudTexture();
    fowUniforms.uCloudK.value = CLOUD_STRENGTH[world.biome] ?? 0.3;
  }

  /** Every bridge, one merged model mesh (see bridges.ts). */
  private buildBridges(): void {
    const { geo, spans } = bridgeGeometry(
      this.world,
      this.look.bridge,
      this.look.steel,
    );
    this.field.spans = spans;
    if (!geo) return;
    const m = new THREE.Mesh(geo, modelMat("normal"));
    m.userData.model = true;
    m.castShadow = true;
    m.receiveShadow = true;
    this.group.add(m);
  }

  /** Terrain surface height at tile point (x, y) (bilinear on the lattice). */
  heightAt(x: number, y: number): number {
    return this.field.heightAt(x, y);
  }

  /** Where a ground vehicle rides: the deck on bridges, else the terrain (fords sink a little). */
  groundAt(x: number, y: number, hover = false): number {
    return this.field.groundAt(x, y, hover);
  }

  /** Height for things that sit ON the surface (decals, rings): water counts as a floor. */
  surfaceAt(x: number, y: number): number {
    return this.field.surfaceAt(x, y);
  }

  /**
   * Thin the trees over squads on show at `points` (x, y pairs, tiles; `n` of
   * them) so they aren't lost under the canopy, for a camera pitched at
   * `cot` (see Canopy.thin). Call every frame, with no points to let the
   * woods grow back.
   */
  thinCanopy(
    points: ArrayLike<number>,
    n: number,
    cot: number,
    dtMs: number,
  ): void {
    this.canopy?.thin(points, n, cot, dtMs);
  }

  /** Whose fog of war to draw (the dev battle viewer's "through red's eyes"). */
  setFogSide(f: Faction): void {
    this.shroud.setSide(f);
  }

  update(dtMs: number, showFog: boolean): void {
    this.time += dtMs;
    this.piles.update();
    // the skirt fades into whatever the sky is (in the final, sRGB-encoded colour)
    const bg = (this.group.parent as THREE.Scene | null)?.background;
    if (bg instanceof THREE.Color)
      this.edge.uFarColor.value.copy(bg).convertLinearToSRGB();
    this.waterTime.value = this.time / 1000;
    fowUniforms.uTime.value = this.time / 1000;
    this.cloud.x -= dtMs * 0.0000125;
    this.cloud.y -= dtMs * 0.000005;
    fowUniforms.uCloudOffset.value.copy(this.cloud);
    fowUniforms.uFowOn.value = showFog ? 1 : 0;
    if (showFog) this.shroud.update(dtMs);
  }

  dispose(): void {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
    });
    this.shroud.dispose();
  }
}
