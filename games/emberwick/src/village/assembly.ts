import { buildInn } from './inn/spec.js';
import { buildStore } from './store.js';
import { buildSmithy } from './smithy.js';
import { buildChapel } from './chapel.js';
import { buildTower } from './tower/tower.js';
import { buildBakery } from './bakery.js';
import { buildWeaver } from './weaver.js';
import { buildFisher } from './fisher.js';

export function buildVillage() {
  buildInn();
  buildStore();
  buildSmithy();
  buildChapel();
  buildTower();
  buildBakery();
  buildWeaver();
  buildFisher();
}
