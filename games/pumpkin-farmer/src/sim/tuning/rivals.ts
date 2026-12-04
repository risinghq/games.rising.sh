import type { Rival } from './types.js';
import { table } from './types.js';

export const rivals = {
  ...table<Rival>()({
  // wave 3: Vance 930 +3.8%/yr and Big Tom +3.5%/yr (design 950 / 900, +5%) keep year 1 winnable (~13%) and the Grange
  // lines a catch-up tool; the raccoons' first legit giant 1,100 (design 1,150); Lindqvist at her 1,450 peak (design +2%/yr)
  // and 45% attendance (design 50%) so she is the boss you sometimes beat. Balanced P(1st) 13/24/40/29/40% (Y1-Y5).
  vance: { name: 'Augustus Vance', farm: 'Vance Family Pumpkins', species: 'beaver', W0: 930, sd: 0.09, g: 0.038, dq: 0.05, beauty: 0.62, boast: 0 },
  tom: { name: 'Big Tom', farm: "Big Tom's Pumpkin Ranch", species: 'coyote', W0: 900, sd: 0.18, g: 0.035, dq: 0.25, beauty: 0.45, boast: 0.2 },
  mavis: { name: 'Mavis', farm: "Playin' Possum Pumpkins", species: 'possum', W0: 850, sd: 0.12, g: 0.04, dq: 0.08, beauty: 0.60, noShow: 0.4, boast: null },
  hoot: { name: 'Prof. Hoot', farm: 'Hootenanny Hollow', species: 'owl', W0: 760, sd: 0.08, g: 0.03, dq: 0.08, beauty: 0.70, boast: 0.05, last: true },
  vale: { name: 'Sienna Vale', farm: 'Gourdgeous', species: 'fox', W0: 540, sd: 0.08, g: 0.02, dq: 0.05, beauty: 0.85, boast: -0.05 },
  raccoons: { name: 'The Parking Lot Patch', farm: 'The Parking Lot Patch', species: 'raccoon', gag: true, legitFromYear: 5, W0: 1100, sd: 0.10, g: 0.03, dq: 0.08 },
  lindqvist: { name: 'Ingrid Lindqvist', farm: 'visiting legend', species: 'skunk', W0: 1450, sd: 0.10, g: 0, dq: 0.15, beauty: 0.50, fromYear: 4, attends: 0.45 },
  }),
  rubberBand: 0.06,
  record: { W: 1612, who: 'Vance Sr.', year: 1987 },
};
