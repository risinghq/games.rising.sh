import { RAPTOR_DESIGNS } from "./raptor";
import { LANCER_DESIGNS } from "./lancer";
import { HORNET_DESIGNS } from "./hornet";
import { FLAK_CRAWLER_DESIGNS } from "./flak-crawler";
import { MORTAR_DESIGNS } from "./mortar";
import type { Design } from "../parts";

export const DESIGNS: Design[] = [
  ...RAPTOR_DESIGNS,
  ...LANCER_DESIGNS,
  ...HORNET_DESIGNS,
  ...FLAK_CRAWLER_DESIGNS,
  ...MORTAR_DESIGNS,
];
