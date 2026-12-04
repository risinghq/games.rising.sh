// The hanging sign stands perpendicular to the facade, with a lantern either side of the door.
import { PI } from '../../core/shared.js';
import { PAT } from '../../core/materials/pattern_ids_uniforms.js';
import { box, cyl, sph } from '../../core/geometry/primitives.js';
import { MET, WOOD } from '../../props/context.js';
import { wallLantern } from '../../props/lights_plants.js';

export function hangInnSign() {
  wallLantern(-3.55, 1.95, 0.15, 0, { int: 5 });
  wallLantern(-1.45, 1.95, 0.15, 0, { int: 5 });
  box(0.3, 2.95, 0.6, 0.07, 0.07, 1.0, MET.iron);
  box(0.3, 2.0, 0.85, 0.07, 0.85, 1.1, WOOD.dark, PAT.PLANK);
  box(0.3, 2.06, 0.85, 0.09, 0.73, 0.98, 0x2d4a3a, PAT.NOISE);
  sph(0.3, 2.45, 0.85, 0.27, MET.gold, PAT.METAL, { det: 1, sx: 0.5, sz: 1.2 });
  sph(0.3, 2.68, 1.12, 0.1, MET.gold, PAT.METAL, { det: 1, sx: 0.5 });
  cyl(0.3, 2.62, 1.2, 0.0, 0.04, 0.12, 4, 0xe08a2a, 0, { rx: PI / 2 });
}
