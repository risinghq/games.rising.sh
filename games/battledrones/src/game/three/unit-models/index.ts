import type { UnitKind, Faction } from "../../../sim/types";
import { GOLIATH_RIG, goliathStatic } from "../goliath";
import { botHeight, squadStatic, type BotKind } from "../infantry";
import { teamFaction, type ModelDef, type Team } from "../model-kit";
import {
  stingerModel,
  flakCrawlerModel,
  mortarModel,
  mastodonModel,
  lancerModel,
  harvesterModel,
  scoutModel,
  menderModel,
} from "./ground";
import { waspModel, raptorModel, hornetModel } from "./air";
import { condorModel } from "./condor";

type UnitBuilder = (t: Team) => ModelDef;

export const UNIT_MODELS: Record<UnitKind, UnitBuilder> = {
  stinger: stingerModel,
  "flak-crawler": flakCrawlerModel,
  mortar: mortarModel,
  mastodon: mastodonModel,
  lancer: lancerModel,
  harvester: harvesterModel,
  scout: scoutModel,
  wasp: waspModel,
  raptor: raptorModel,
  hornet: hornetModel,
  mender: menderModel,
  // the map draws the Goliath as a posed rig (goliath.ts); this is it standing at rest, every part baked into one
  goliath: (t) => ({
    hull: goliathStatic(teamFaction(t)),
    mount: [0, 0, 0],
    muzzle: [0, 2.1, -0.5],
    rotors: [],
    height: GOLIATH_RIG.height,
  }),
  // robot infantry: the map draws each squad as an animated rig (infantry.ts); this is the squad at ease
  trooper: (t) => squadModel("trooper", t),
  "rocket-squad": (t) => squadModel("rocket-squad", t),
  sniper: (t) => squadModel("sniper", t),
  condor: condorModel,
};

function squadModel(kind: BotKind, t: Team): ModelDef {
  const f: Faction = teamFaction(t);
  const h = botHeight(kind);
  return {
    hull: squadStatic(kind, f),
    mount: [0, 0, 0],
    muzzle: [0, h * 0.75, -0.3],
    rotors: [],
    height: h,
  };
}
