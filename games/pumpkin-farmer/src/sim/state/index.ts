export type { FeedId, Rng, Prefs } from "./core.js";
export type { WeatherForecast, WeatherDay, ArchetypeId } from "./weather.js";
export type { LedgerYear, ShopId, HireId, ItemId, Owned } from "./economy.js";
export type {
  PatchRowStock,
  PatchRowBy,
  PatchRowFruit,
  PatchRow,
  PatchBarnLot,
  PatchFad,
  PatchShiny,
  PatchVolunteer,
  PatchReportRowLost,
  PatchReportRow,
  PatchReportOct,
  PatchShelfLast,
} from "./patch.js";
export type {
  Plump,
  Haplotype,
  Genome,
  GeneticsSeed,
  GeneticsOffer,
} from "./genetics.js";
export type { GiantFather, GiantScarsBy, GiantPlant, Giant } from "./giant.js";
export type {
  SeasonFarmerTask,
  SeasonFarmer,
  SeasonReview,
  SeasonDay,
  SeasonTotals,
  CrowdEntry,
  FamilyWant,
  FamilyKid,
  Walker,
  Family,
  Car,
  Season,
} from "./season.js";
export type {
  Grade,
  WatchPair,
  WatchResult,
  LiftResult,
  Standing,
  Prize,
  WeighoffStep,
  WeighoffStepOf,
  WeighoffEntry,
  WeighoffRival,
  WeighoffPrettyBoard,
} from "./weighoff.js";
export type { WinterEdition, Winter, Scrapbook } from "./winter.js";
export type {
  MischiefPin,
  MischiefVisit,
  MischiefPamelaVisit,
  Mischief,
} from "./mischief.js";
export type { CrawlPick, CrawlGuesse, CrawlTapeGreen, Crawl } from "./crawl.js";
export type { Glide, StoryDialog, StoryGoal, StoryLog } from "./story.js";
export type { EventsActive, SlotKey } from "./events.js";
import type { Clock, Meta, Prefs, Rep, Rng } from "./core.js";
import type { Crawl } from "./crawl.js";
import type { Hires, Ledger, Loan, Owned } from "./economy.js";
import type { Events } from "./events.js";
import type { Genetics } from "./genetics.js";
import type { Giant } from "./giant.js";
import type { Mischief, Pokes } from "./mischief.js";
import type { Patch } from "./patch.js";
import type { Season } from "./season.js";
import type { Story } from "./story.js";
import type { Weather } from "./weather.js";
import type { Weighoff } from "./weighoff.js";
import type { Firsts, Scrapbook, Winter } from "./winter.js";

export interface State {
  v: number;
  seed: number;
  meta: Meta;
  rng: Record<string, Rng>;
  clock: Clock;
  rep: Rep;
  unlocks: Record<string, boolean>;
  prefs: Prefs;
  weather: Weather;
  cash: number;
  loan: Loan;
  ledger: Ledger;
  owned: Owned;
  hires: Hires;
  patch: Patch;
  genetics: Genetics;
  giant: Giant;
  season: Season;
  weighoff: Weighoff;
  winter: Winter;
  scrapbook: Scrapbook[];
  firsts: Firsts;
  mischief: Mischief;
  pokes: Pokes;
  crawl: Crawl;
  story: Story;
  events: Events;
}
