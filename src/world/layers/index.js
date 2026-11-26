// layers/index.js: the nine scenes, smallest first.
// The order matters: each layer's `slot` says where the previous one sits.
import { transistor } from './transistor.js';
import { gates } from './gates.js';
import { core } from './core.js';
import { die } from './die.js';
import { board } from './board.js';
import { laptop } from './laptop.js';
import { datacenter } from './datacenter.js';
import { city } from './city.js';
import { planet } from './planet.js';

export function buildLayers({ chips = [] } = {}) {
  return [transistor(), gates(), core(), die(), board({ chips }), laptop(), datacenter(), city(), planet()];
}

// Notes:
// - Layer ids here ('transistor', 'gates', ...) are what `layer:` in
//   content.js refers to.
// - Each layer returns { id, name, size, group, slot, view, focus?, update? }.
